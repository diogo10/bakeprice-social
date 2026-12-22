import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { createSqliteEditorialStore, type EditorialStore } from "../src/editorial-store.js";

const openStores: EditorialStore[] = [];
const temporaryDirectories: string[] = [];

function memoryStore() {
  const store = createSqliteEditorialStore(":memory:");
  openStores.push(store);
  return store;
}

function draft(id: string, market: "PT" | "BR" = "PT", caption = `Caption ${id}`) {
  return {
    id,
    market,
    week: "2026-W52",
    date: "2026-12-22",
    channel: "feed" as const,
    format: "Carrossel",
    theme: "Rentabilidade",
    caption,
  };
}

afterEach(() => {
  for (const store of openStores.splice(0)) store.close();
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("SQLite editorial store — hardening", () => {
  it("isolates Portugal and Brazil filters without leaking drafts", () => {
    const store = memoryStore();
    store.saveDrafts([draft("pt-1", "PT"), draft("br-1", "BR")]);

    assert.deepEqual(store.listDrafts({ market: "PT" }).map((item) => item.id), ["pt-1"]);
    assert.deepEqual(store.listDrafts({ market: "BR" }).map((item) => item.id), ["br-1"]);
    assert.deepEqual(store.listDrafts({ market: "PT", week: "2026-W52" }).map((item) => item.market), ["PT"]);
  });

  it("keeps the original record when a draft ID is submitted twice", () => {
    const store = memoryStore();
    store.saveDrafts([draft("duplicate", "PT", "Original")]);
    const saved = store.saveDrafts([draft("duplicate", "BR", "Replacement")]);

    assert.equal(saved.length, 1);
    assert.equal(saved[0]!.market, "PT");
    assert.equal(saved[0]!.caption, "Original");
    assert.equal(store.history("duplicate").filter((event) => event.action === "created").length, 1);
  });

  it("rolls back the entire batch if one insert violates a SQLite constraint", () => {
    const store = memoryStore();
    const invalid = { ...draft("invalid-market"), market: "US" as unknown as "PT" };
    assert.throws(() => store.saveDrafts([draft("must-rollback"), invalid]));
    assert.equal(store.getDraft("must-rollback"), null);
    assert.equal(store.getDraft("invalid-market"), null);
  });

  it("records caption revisions and the complete event history", () => {
    const store = memoryStore();
    store.saveDrafts([draft("history-1", "PT", "First version")]);
    const edited = store.editDraft("history-1", "Second version");

    assert.equal(edited?.caption, "Second version");
    const history = store.history("history-1");
    assert.deepEqual(history.map((event) => event.action), ["created", "edited"]);
    const revision = history.find((event) => event.action === "edited");
    assert.equal(revision?.previousCaption, "First version");
    assert.equal(revision?.newCaption, "Second version");
  });

  it("allows rejected drafts to be revised and returns them to draft status", () => {
    const store = memoryStore();
    store.saveDrafts([draft("rework-1")]);
    const rejected = store.setDecision("rework-1", "rejected", "Rever a chamada para ação.");
    assert.equal(rejected?.status, "rejected");

    const revised = store.editDraft("rework-1", "Caption revista");
    assert.equal(revised?.status, "draft");
    assert.equal(revised?.approved, false);
    assert.equal(revised?.caption, "Caption revista");
    assert.equal(store.history("rework-1").some((event) => event.note === "Rever a chamada para ação."), true);
  });

  it("locks approved drafts against edits and further decisions", () => {
    const store = memoryStore();
    store.saveDrafts([draft("approved-1")]);
    const approved = store.setDecision("approved-1", "approved", "Validado.");
    assert.equal(approved?.status, "approved");
    assert.equal(approved?.approved, true);
    assert.equal(approved?.publicationEnabled, false);
    assert.equal(store.editDraft("approved-1", "Attempted edit"), null);
    assert.equal(store.setDecision("approved-1", "rejected"), null);
    assert.equal(store.getDraft("approved-1")?.caption, "Caption approved-1");
    assert.equal(store.getDraft("approved-1")?.publicationEnabled, false);
  });

  it("persists drafts, status and history after closing and reopening the database", () => {
    const directory = mkdtempSync(join(tmpdir(), "bakeprice-editorial-"));
    temporaryDirectories.push(directory);
    const file = join(directory, "editorial.sqlite");
    const first = createSqliteEditorialStore(file);
    first.saveDrafts([draft("persistent-1", "BR", "Before restart")]);
    first.editDraft("persistent-1", "After restart");
    first.close();

    const reopened = createSqliteEditorialStore(file);
    openStores.push(reopened);
    const restored = reopened.getDraft("persistent-1");
    assert.equal(restored?.market, "BR");
    assert.equal(restored?.caption, "After restart");
    assert.deepEqual(reopened.history("persistent-1").map((event) => event.action), ["created", "edited"]);
    assert.equal(restored?.publicationEnabled, false);
  });

  it("never marks any saved draft as publishable, including approved drafts", () => {
    const store = memoryStore();
    store.saveDrafts([draft("safety-draft")]);
    store.setDecision("safety-draft", "approved");

    const [saved] = store.listDrafts();
    assert.equal(saved?.publicationEnabled, false);
    assert.equal(saved?.approved, true);
  });
});
