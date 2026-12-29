import test from "node:test";
import assert from "node:assert/strict";
import { buildSafariVisiblePostsScript, cleanInstagramCaption, parseSafariVisiblePosts } from "../src/safari-discovery.js";
import { scoreBakePriceRelevance } from "../src/instagram-relevance.js";

test("Safari discovery script reads visible post links and caps collection", () => {
  const script = buildSafariVisiblePostsScript(12);
  assert.ok(script.includes("querySelectorAll") && script.includes("/p/"), "script must select Instagram post links");
  assert.match(script, /repeat with safariWindow in windows/);
  assert.match(script, /repeat with safariTab in tabs of safariWindow/);
  assert.match(script, /targetTab is missing value/);
  assert.ok(script.includes('closest(\\"article\\")'));
  assert.ok(script.includes('span[dir=\\"auto\\"]'));
  assert.match(script, /uiPattern/);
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

test("caption cleaner removes common Instagram interface labels", () => {
  const caption = cleanInstagramCaption("Suggested for you\nFollow\nA mesa da virada já tem lugar reservado para a sobremesa?\nLiked by lamissdoceria and others\n23h");
  assert.equal(caption, "A mesa da virada já tem lugar reservado para a sobremesa?");
});

test("discovery parser cleans interface noise from extracted captions", () => {
  const posts = parseSafariVisiblePosts(JSON.stringify({ url: "https://www.instagram.com/", posts: [
    { username: "dan_doce", postUrl: "https://www.instagram.com/p/ABC123/", caption: "Follow\nBolos artesanais para a tua mesa\nSuggested for you" },
  ] }));
  assert.equal(posts[0].caption, "Bolos artesanais para a tua mesa");
});

test("caption cleaner drops suggested-feed metadata mixed with location labels", () => {
  assert.equal(cleanInstagramCaption("Suggested for youSão Paulo CapitalSão Paulo Capital"), "");
  assert.equal(cleanInstagramCaption("Liked by lamissdoceria and others"), "");
});

test("relevance scoring prioritizes bakery and dessert content", () => {
  const dessert = scoreBakePriceRelevance("A mesa da virada já tem lugar reservado para a sobremesa?", "dan_doce");
  assert.ok(dessert.score >= 30);
  assert.ok(dessert.matchedTopics.includes("bolos e sobremesas"));
  const bakery = scoreBakePriceRelevance("De volta para mais uma semana deliciosa", "ildocesabor.coimbra");
  assert.ok(bakery.score > 0);
});

test("relevance scoring excludes packaging suppliers even when they mention money", () => {
  const result = scoreBakePriceRelevance("STOP spending extra money on custom-printed packaging!", "stampifypro");
  assert.equal(result.score, 0);
  assert.ok(result.excludedSignals.includes("fornecedores de embalagens e impressão"));
});

test("money alone is not enough to classify a post as costs and pricing", () => {
  const result = scoreBakePriceRelevance("Save money on your next purchase", "genericbrand");
  assert.equal(result.score, 0);
});

test("relevance scoring prioritizes bakery and dessert content", () => {
  const dessert = scoreBakePriceRelevance("A mesa da virada já tem lugar reservado para a sobremesa?", "dan_doce");
  assert.ok(dessert.score >= 30);
  assert.ok(dessert.matchedTopics.includes("bolos e sobremesas"));
  const bakery = scoreBakePriceRelevance("De volta para mais uma semana deliciosa", "ildocesabor.coimbra");
  assert.ok(bakery.score > 0);
});

test("relevance scoring excludes packaging suppliers even when they mention money", () => {
  const result = scoreBakePriceRelevance("STOP spending extra money on custom-printed packaging!", "stampifypro");
  assert.equal(result.score, 0);
  assert.ok(result.excludedSignals.includes("fornecedores de embalagens e impressão"));
});

test("money alone is not enough to classify a post as costs and pricing", () => {
  const result = scoreBakePriceRelevance("Save money on your next purchase", "genericbrand");
  assert.equal(result.score, 0);
});
