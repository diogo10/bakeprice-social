import test from "node:test";
import assert from "node:assert/strict";
import { buildSafariVisiblePostsScript, parseSafariVisiblePosts } from "../src/safari-discovery.js";

test("Safari discovery script reads visible post links and caps collection", () => {
  const script = buildSafariVisiblePostsScript(12);
  assert.match(script, /a\[href\*="\/p\/"\]/);
  assert.match(script, /repeat with safariWindow in windows/);
  assert.match(script, /repeat with safariTab in tabs of safariWindow/);
  assert.match(script, /targetTab is missing value/);
  assert.match(script, /closest\("article"\)/);
  assert.match(script, /posts.length >= 12/);
  assert.doesNotMatch(script, /click\(|\.click\(|document\.cookie|localStorage/);
});

test("Safari discovery parser accepts and deduplicates Instagram post URLs", () => {
  const posts = parseSafariVisiblePosts(JSON.stringify({ url: "https://www.instagram.com/", posts: [
    { username: "pastelaria", postUrl: "https://www.instagram.com/p/ABC123/", caption: "bolo" },
    { username: "pastelaria", postUrl: "https://www.instagram.com/p/ABC123/", caption: "duplicado" },
    { username: "confeitaria", postUrl: "https://www.instagram.com/reel/XYZ987/", caption: "reel" },
  ] }));
  assert.equal(posts.length, 2);
  assert.equal(posts[0].username, "pastelaria");
});

test("Safari discovery parser rejects non-Instagram pages and malformed URLs", () => {
  assert.throws(() => parseSafariVisiblePosts(JSON.stringify({ url: "https://example.com", posts: [] })));
  const posts = parseSafariVisiblePosts(JSON.stringify({ url: "https://www.instagram.com/", posts: [
    { username: "bad", postUrl: "https://example.com/p/ABC/", caption: "" },
  ] }));
  assert.equal(posts.length, 0);
});
