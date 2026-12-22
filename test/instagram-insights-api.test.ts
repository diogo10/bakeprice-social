import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import type { Server } from "node:http";
import { createApp, type InstagramServices } from "../src/app.js";
import type { SnapshotStore, WeeklySnapshot } from "../src/instagram-insights.js";

const PASSWORD = "snapshot-api-test";
const saved: WeeklySnapshot[] = [];
const store: SnapshotStore = {
  async list() { return [...saved]; },
  async save(snapshot) {
    const existing = saved.find((item) => item.week === snapshot.week);
    if (existing) return { created: false, snapshot: existing };
    saved.push(snapshot);
    return { created: true, snapshot };
  },
};
const services: InstagramServices = {
  async getInstagramConnectionDiagnostics() { return {}; },
  async getInstagramSessionStatus() { return {}; },
  async listInstagramTools() { return []; },
  async getInstagramReadToolSchemas() { return []; },
  async getInstagramProfile() { return {}; },
  async getInstagramRecentMedia() { return { data: [] }; },
  async getInstagramOverview() {
    return {
      profile: { username: "bakepriceofficial", followers_count: 100 },
      media: { data: [
        { id: "p1", caption: "Preço e margem", media_type: "VIDEO", like_count: 30, comments_count: 5 },
        { id: "p2", caption: "Custos de ingredientes", media_type: "IMAGE", like_count: 10, comments_count: 2 },
      ] },
    };
  },
};
const server = createApp(services, PASSWORD, store).listen(0);
const address = await new Promise<{ port: number }>((resolve) => server.once("listening", () => resolve(server.address() as { port: number })));
const baseUrl = `http://127.0.0.1:${address.port}`;
after(() => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
async function request(path: string, method = "GET", authenticated = true) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: authenticated ? { "x-dashboard-password": PASSWORD } : {},
  });
}

describe("Instagram insights API", () => {
  it("protects performance comparison with dashboard authentication", async () => {
    assert.equal((await request("/api/instagram/performance-comparison", "GET", false)).status, 401);
    const response = await request("/api/instagram/performance-comparison");
    const body = await response.json() as any;
    assert.equal(response.status, 200);
    assert.equal(body.readOnly, true);
    assert.equal(body.comparison.sample.measuredPostCount, 2);
    assert.equal(body.comparison.mediaTypePerformance.length, 2);
    assert.equal(body.comparison.themePerformance.length, 2);
  });

  it("captures one weekly snapshot and rejects duplicate captures", async () => {
    const first = await request("/api/instagram/snapshots/capture", "POST");
    const firstBody = await first.json() as any;
    assert.equal(first.status, 201);
    assert.equal(firstBody.created, true);
    const duplicate = await request("/api/instagram/snapshots/capture", "POST");
    const duplicateBody = await duplicate.json() as any;
    assert.equal(duplicate.status, 200);
    assert.equal(duplicateBody.created, false);
    assert.equal(saved.length, 1);
  });

  it("returns persisted history and week-over-week comparison", async () => {
    const response = await request("/api/instagram/snapshots");
    const body = await response.json() as any;
    assert.equal(response.status, 200);
    assert.equal(body.readOnly, true);
    assert.equal(body.history.snapshotCount, 1);
    assert.equal(body.history.current.totals.interactions, 47);
    assert.equal(body.history.changes, null);
  });
});
