import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractInstagramMediaItems } from "../src/instagram-normalize.js";

describe("extractInstagramMediaItems", () => {
  it("accepts the standard Graph API data array", () => {
    const media = [{ id: "m1", caption: "BakePrice", media_type: "IMAGE" }];
    assert.deepEqual(extractInstagramMediaItems({ data: media }), media);
  });

  it("unwraps Composio response/result/output envelopes", () => {
    const media = [{ id: "m2", permalink: "https://instagram.com/p/example" }];
    assert.deepEqual(
      extractInstagramMediaItems({ response: { result: { output: { media } } } }),
      media,
    );
  });

  it("accepts items, posts and provider media collection names", () => {
    const media = [{ id: "m3", timestamp: "2026-12-22T10:00:00Z" }];
    for (const key of ["items", "posts", "instagram_media", "ig_user_media", "recent_media"]) {
      assert.deepEqual(extractInstagramMediaItems({ [key]: media }), media, key);
    }
  });

  it("does not mistake unrelated arrays for media", () => {
    assert.equal(extractInstagramMediaItems({ permissions: ["read", "basic"] }), undefined);
    assert.equal(extractInstagramMediaItems({ data: { count: 10 } }), undefined);
  });

  it("returns an empty media list when the provider explicitly returns an empty collection", () => {
    assert.deepEqual(extractInstagramMediaItems({ data: [] }), []);
  });
});
