import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  buildInstagramPerformanceComparison, compareWeeklySnapshots,
  createFileSnapshotStore, createWeeklySnapshot,
} from "../src/instagram-insights.js";
import { buildInstagramAnalytics } from "../src/instagram-analytics.js";

describe("Instagram performance comparison", () => {
  it("compares formats and caption themes using measured interactions", () => {
    const result = buildInstagramPerformanceComparison([
      { media_type: "VIDEO", caption: "Como calcular o preço", like_count: 40, comments_count: 5 },
      { media_type: "VIDEO", caption: "Preço de venda", like_count: 20, comments_count: 5 },
      { media_type: "IMAGE", caption: "Custos dos ingredientes", like_count: 10, comments_count: 2 },
      { media_type: "IMAGE", caption: "Sem métricas" },
    ]);
    assert.equal(result.readOnly, true);
    assert.deepEqual(result.sample, { postCount: 4, measuredPostCount: 3 });
    assert.equal(result.mediaTypePerformance[0].mediaType, "VIDEO");
    assert.equal(result.mediaTypePerformance[0].averageInteractions, 35);
    assert.equal(result.themePerformance.find((item) => item.theme === "precificacao")?.postCount, 2);
    assert.ok(result.limitations.length >= 2);
  });

  it("handles empty and malformed collections without inventing a winner", () => {
    const result = buildInstagramPerformanceComparison(null);
    assert.deepEqual(result.mediaTypePerformance, []);
    assert.deepEqual(result.themePerformance, []);
    assert.equal(result.sample.measuredPostCount, 0);
  });
});

describe("weekly snapshots", () => {
  it("creates stable ISO week keys and stores aggregate metrics", () => {
    const analytics = buildInstagramAnalytics({}, [{ id: "p1", like_count: 8, comments_count: 2 }]);
    const comparison = buildInstagramPerformanceComparison([{ media_type: "IMAGE", like_count: 8, comments_count: 2 }]);
    const snapshot = createWeeklySnapshot(analytics, comparison, new Date("2026-12-22T12:00:00.000Z"));
    assert.match(snapshot.week, /^2026-W\d{2}$/);
    assert.equal(snapshot.totals.interactions, 10);
    assert.equal(snapshot.measuredPostCount, 1);
  });

  it("persists snapshots and prevents duplicate captures in the same week", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bakeprice-snapshots-"));
    const path = join(directory, "history.json");
    try {
      const store = createFileSnapshotStore(path);
      const analytics = buildInstagramAnalytics({}, [{ like_count: 5, comments_count: 1 }]);
      const comparison = buildInstagramPerformanceComparison([{ media_type: "IMAGE", like_count: 5, comments_count: 1 }]);
      const first = createWeeklySnapshot(analytics, comparison, new Date("2026-12-22T10:00:00Z"));
      const duplicate = createWeeklySnapshot(analytics, comparison, new Date("2026-12-23T10:00:00Z"));
      assert.equal((await store.save(first)).created, true);
      const second = await store.save(duplicate);
      assert.equal(second.created, false);
      assert.equal((await store.list()).length, 1);
      assert.equal(JSON.parse(await readFile(path, "utf8")).length, 1);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("compares the two latest weekly snapshots and handles zero baselines", () => {
    const base = {
      capturedAt: "2026-01-01T00:00:00.000Z", postCount: 2, measuredPostCount: 2,
      averages: { interactionsPerMeasuredPost: 5 },
      mediaTypePerformance: [], themePerformance: [],
    };
    const result = compareWeeklySnapshots([
      { ...base, week: "2026-W01", totals: { likes: 0, comments: 0, interactions: 0 } },
      { ...base, week: "2026-W02", totals: { likes: 12, comments: 3, interactions: 15 }, averages: { interactionsPerMeasuredPost: 7.5 } },
    ]);
    assert.equal(result.snapshotCount, 2);
    assert.equal(result.changes?.interactions.absolute, 15);
    assert.equal(result.changes?.interactions.percent, null);
    assert.equal(result.changes?.averageInteractions?.percent, 50);
    assert.equal(compareWeeklySnapshots([]).changes, null);
  });
});
