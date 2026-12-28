import test from "node:test";
import assert from "node:assert/strict";
import { createSqliteInstagramEngagementStore } from "../src/instagram-engagement.js";

test("Instagram engagement queue persists local review states and deduplicates URLs", () => {
  const store = createSqliteInstagramEngagementStore(":memory:");
  try {
    const input = {
      username: "@pastelaria.exemplo",
      postUrl: "https://www.instagram.com/p/ABC123/",
      note: "Publicação recente",
    };
    const first = store.add(input);
    assert.equal(first.username, "pastelaria.exemplo");
    assert.equal(first.status, "pending");
    assert.equal(first.note, input.note);

    const duplicate = store.add(input);
    assert.equal(duplicate.id, first.id);
    assert.equal(store.list().length, 1);

    const reviewed = store.updateStatus(first.id, "reviewed");
    assert.equal(reviewed?.status, "reviewed");
    const liked = store.updateStatus(first.id, "liked");
    assert.equal(liked?.status, "liked");
    assert.equal(store.list("pending").length, 0);
    assert.equal(store.list("liked").length, 1);
    assert.equal(store.updateStatus("missing", "skipped"), null);
  } finally {
    store.close();
  }
});
