import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createSqliteEditorialStore } from "../src/editorial-store.js";

const draft = (id: string, market: "PT" | "BR", caption = `Legenda ${id}`) => ({
  id, market, week: "2026-W52", date: market === "PT" ? "2026-12-22" : "2026-12-23",
  channel: "feed" as const, format: "Carrossel", theme: "Rentabilidade", caption,
});

describe("SQLite editorial store", () => {
  it("isolates Portugal and Brazil filters", () => {
    const store = createSqliteEditorialStore(":memory:");
    try {
      store.saveDrafts([draft("pt-1", "PT"), draft("br-1", "BR"), draft("pt-2", "PT")]);
      assert.deepEqual(store.listDrafts({ market: "PT" }).map(x => x.id), ["pt-1", "pt-2"]);
      assert.deepEqual(store.listDrafts({ market: "BR" }).map(x => x.id), ["br-1"]);
      assert.equal(store.listDrafts({ week: "2026-W52" }).length, 3);
    } finally { store.close(); }
  });

  it("orders same-date drafts deterministically by ID", () => {
    const store = createSqliteEditorialStore(":memory:");
    try {
      store.saveDrafts([
        draft("pt-2", "PT"),
        draft("pt-1", "PT"),
        draft("br-1", "BR"),
      ]);
      assert.deepEqual(store.listDrafts({ market: "PT" }).map(x => x.id), ["pt-1", "pt-2"]);
      assert.deepEqual(store.listDrafts().map(x => x.id), ["br-1", "pt-1", "pt-2"]);
    } finally { store.close(); }
  });

  it("does not overwrite duplicate IDs", () => {
    const store = createSqliteEditorialStore(":memory:");
    try {
      store.saveDrafts([draft("same", "PT", "Original")]);
      store.saveDrafts([draft("same", "PT", "Duplicado")]);
      assert.equal(store.getDraft("same")?.caption, "Original");
      assert.equal(store.history("same").filter(x => x.action === "created").length, 1);
    } finally { store.close(); }
  });

  it("persists edits, revisions and approval locks across database reopen", () => {
    const dir = mkdtempSync(join(tmpdir(), "bakeprice-editorial-"));
    const path = join(dir, "editorial.sqlite");
    let store = createSqliteEditorialStore(path);
    try {
      store.saveDrafts([draft("persist", "PT")]);
      store.editDraft("persist", "Legenda revista");
      store.setDecision("persist", "approved", "Aprovado no teste");
    } finally { store.close(); }
    store = createSqliteEditorialStore(path);
    try {
      const saved = store.getDraft("persist");
      assert.equal(saved?.caption, "Legenda revista");
      assert.equal(saved?.status, "approved");
      assert.equal(saved?.approved, true);
      assert.equal(saved?.publicationEnabled, false);
      assert.equal(store.editDraft("persist", "Não alterar"), null);
      const events = store.history("persist");
      assert.equal(events.filter(x => x.action === "created").length, 1);
      assert.equal(events.filter(x => x.action === "edited").length, 2);
      assert.equal(events.filter(x => x.action === "approved").length, 1);
      const revision = events.find(x => x.action === "edited" && x.previousCaption);
      assert.equal(revision?.previousCaption, "Legenda persist");
      assert.equal(revision?.newCaption, "Legenda revista");
    } finally { store.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("allows rejected drafts to be revised back to draft", () => {
    const store = createSqliteEditorialStore(":memory:");
    try {
      store.saveDrafts([draft("rework", "BR")]);
      store.setDecision("rework", "rejected", "Rever CTA");
      const revised = store.editDraft("rework", "Legenda corrigida");
      assert.equal(revised?.status, "draft");
      assert.equal(revised?.publicationEnabled, false);
      assert.ok(store.history("rework").some(x => x.action === "rejected"));
    } finally { store.close(); }
  });

  it("handles missing IDs and keeps approval separate from publication", () => {
    const store = createSqliteEditorialStore(":memory:");
    try {
      assert.equal(store.getDraft("missing"), null);
      assert.equal(store.editDraft("missing", "x"), null);
      assert.equal(store.setDecision("missing", "approved"), null);
      store.saveDrafts([draft("safe", "PT")]);
      assert.equal(store.setDecision("safe", "approved")?.publicationEnabled, false);
    } finally { store.close(); }
  });
});
