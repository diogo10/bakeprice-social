import test from "node:test";
import assert from "node:assert/strict";
import { createSqliteEditorialStore } from "../src/editorial-store.js";

test("comeback campaign is saved once and publication state persists in SQLite", () => {
  const store = createSqliteEditorialStore(":memory:");
  const campaign = {
    id: "bakeprice-comeback-pt-2026-12",
    market: "PT" as const,
    channel: "feed" as const,
    format: "single_image",
    caption: "O BakePrice está de volta.",
    imagePath: "data/instagram/comeback/bakeprice-comeback-instagram.jpg",
    imageUrl: "https://raw.githubusercontent.com/diogo10/bakeprice-social/main/data/instagram/comeback/bakeprice-comeback-instagram.jpg",
  };

  const first = store.saveCampaign(campaign);
  const second = store.saveCampaign({ ...campaign, caption: "Não deve substituir a versão existente." });
  assert.equal(first.status, "draft");
  assert.equal(second.caption, campaign.caption);
  assert.equal(store.getCampaign(campaign.id)?.imageUrl, campaign.imageUrl);

  const published = store.markCampaignPublished(campaign.id, "ig-media-123", "https://www.instagram.com/p/example/");
  assert.equal(published.status, "published");
  assert.equal(published.mediaId, "ig-media-123");
  assert.equal(published.permalink, "https://www.instagram.com/p/example/");
  assert.equal(store.getCampaign(campaign.id)?.status, "published");
  store.close();
});
