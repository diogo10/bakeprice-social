import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildInstagramAnalytics } from "../src/instagram-analytics.js";

describe("buildInstagramAnalytics", () => {
  it("calculates totals, averages, engagement rate and top posts", () => {
    const result = buildInstagramAnalytics(
      { followers_count: 1000 },
      [
        { id: "p1", caption: "Primeiro", media_type: "IMAGE", like_count: 100, comments_count: 10 },
        { id: "p2", caption: "Segundo", media_type: "VIDEO", like_count: 50, comments_count: 5 },
      ],
    );
    assert.equal(result.readOnly, true);
    assert.equal(result.postCount, 2);
    assert.equal(result.measuredPostCount, 2);
    assert.equal(result.metricsCoveragePercent, 100);
    assert.deepEqual(result.totals, { likes: 150, comments: 15, interactions: 165 });
    assert.equal(result.averages.interactionsPerMeasuredPost, 82.5);
    assert.equal(result.engagementRatePerPost, 8.25);
    assert.deepEqual(result.mediaTypeCounts, { IMAGE: 1, VIDEO: 1 });
    assert.equal(result.topPosts[0].id, "p1");
  });

  it("supports string-form numeric metrics and alternative provider field names", () => {
    const result = buildInstagramAnalytics(
      { followers: "500" },
      [{ media_id: "p1", likes: "20", comments: "3", text: "Post", url: "https://example.com/p/1" }],
    );
    assert.equal(result.followers, 500);
    assert.equal(result.totals.interactions, 23);
    assert.equal(result.topPosts[0].permalink, "https://example.com/p/1");
  });

  it("does not treat unavailable metrics as measured zero", () => {
    const result = buildInstagramAnalytics(
      { followers_count: 100 },
      [{ id: "p1", caption: "No metrics" }, { id: "p2", like_count: 10 }],
    );
    assert.equal(result.postCount, 2);
    assert.equal(result.measuredPostCount, 1);
    assert.equal(result.metricsCoveragePercent, 50);
    assert.equal(result.averages.interactionsPerMeasuredPost, 10);
    assert.equal(result.topPosts.length, 1);
  });

  it("returns null averages and engagement when no metrics or followers exist", () => {
    const result = buildInstagramAnalytics({}, [{ id: "p1" }]);
    assert.equal(result.averages.likesPerMeasuredPost, null);
    assert.equal(result.averages.commentsPerMeasuredPost, null);
    assert.equal(result.engagementRatePerPost, null);
    assert.equal(result.followers, null);
  });

  it("handles empty or malformed inputs safely", () => {
    const result = buildInstagramAnalytics(null, { data: [] });
    assert.equal(result.postCount, 0);
    assert.equal(result.metricsCoveragePercent, null);
    assert.deepEqual(result.totals, { likes: 0, comments: 0, interactions: 0 });
    assert.deepEqual(result.topPosts, []);
    assert.deepEqual(result.mediaTypeCounts, {});
  });

  it("ignores negative, infinite and non-numeric metrics", () => {
    const result = buildInstagramAnalytics(
      { followers_count: -1 },
      [{ id: "p1", like_count: -4, comments_count: "many" }],
    );
    assert.equal(result.followers, null);
    assert.equal(result.measuredPostCount, 0);
    assert.equal(result.topPosts.length, 0);
  });
});
