import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildInstagramContentRecommendations } from "../src/instagram-recommendations.js";

const sample = {
  postCount: 8,
  measuredPostCount: 6,
  followers: 1200,
  mediaTypeCounts: { IMAGE: 3, VIDEO: 5 },
  topPosts: [
    { id: "p1", caption: "Como calcular o preço e a margem da receita", mediaType: "VIDEO", interactions: 120 },
    { id: "p2", caption: "Custos dos ingredientes", mediaType: "IMAGE", interactions: 70 },
  ],
};

describe("buildInstagramContentRecommendations", () => {
  it("uses the top-post sample and returns actionable recommendations", () => {
    const result = buildInstagramContentRecommendations(sample, "PT");
    assert.equal(result.readOnly, true);
    assert.equal(result.market, "PT");
    assert.equal(result.evidence, "moderate");
    assert.equal(result.sample.topPostInteractions, 120);
    assert.equal(result.recommendations.length, 4);
    assert.equal(result.recommendations[0].format, "Reel");
    assert.match(result.recommendations[0].angle, /precificação/);
    assert.ok(result.testingPlan.length >= 3);
    assert.ok(result.limitations.length >= 3);
  });

  it("localizes calls to action for Brazil", () => {
    const result = buildInstagramContentRecommendations(sample, "BR");
    assert.equal(result.market, "BR");
    assert.match(result.recommendations[0].hook, /Você/);
    assert.match(result.recommendations[1].cta, /Conheça/);
  });

  it("marks small samples as limited and does not invent a best post", () => {
    const result = buildInstagramContentRecommendations({
      ...sample,
      measuredPostCount: 2,
      topPosts: [{ id: "p1", caption: "", mediaType: "IMAGE", interactions: 5 }],
    });
    assert.equal(result.evidence, "limited");
    assert.equal(result.sample.topPostInteractions, 5);
  });

  it("provides safe starter ideas when metrics are unavailable", () => {
    const result = buildInstagramContentRecommendations({
      postCount: 0,
      measuredPostCount: 0,
      followers: null,
      mediaTypeCounts: {},
      topPosts: [],
    });
    assert.equal(result.evidence, "insufficient");
    assert.equal(result.sample.bestMediaTypeInSample, null);
    assert.equal(result.recommendations.length, 4);
    assert.ok(result.evidenceText.includes("não há métricas suficientes"));
  });
});
