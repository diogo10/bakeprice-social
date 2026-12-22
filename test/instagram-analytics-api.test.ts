import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp, type InstagramServices } from "../src/app.js";

const PASSWORD = "analytics-integration-test";
const servers: Server[] = [];
let overviewCalls = 0;

const services: InstagramServices = {
  async getInstagramConnectionDiagnostics() { return {}; },
  async getInstagramSessionStatus() { return {}; },
  async listInstagramTools() { return []; },
  async getInstagramReadToolSchemas() { return []; },
  async getInstagramProfile() { return {}; },
  async getInstagramRecentMedia() { return {}; },
  async getInstagramOverview() {
    overviewCalls += 1;
    return {
      readOnly: true,
      profile: { username: "bakepriceofficial", followers_count: 1000 },
      media: { data: [
        { id: "post-1", caption: "Ficha técnica", media_type: "IMAGE", like_count: 100, comments_count: 10 },
        { id: "post-2", caption: "Preço certo", media_type: "VIDEO", like_count: 50, comments_count: 5 },
      ] },
    };
  },
};

async function startServer(overrides: Partial<InstagramServices> = {}) {
  const server = createApp({ ...services, ...overrides }, PASSWORD).listen(0);
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

afterEach(async () => {
  overviewCalls = 0;
  await Promise.all(servers.splice(0).map((server) =>
    new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    ),
  ));
});

describe("Instagram analytics API", () => {
  it("returns authenticated read-only analytics derived from recent media", async () => {
    const base = await startServer();
    const response = await fetch(`${base}/api/instagram/analytics`, {
      headers: { "x-dashboard-password": PASSWORD },
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.readOnly, true);
    assert.equal(body.analytics.postCount, 2);
    assert.equal(body.analytics.totals.interactions, 165);
    assert.equal(body.analytics.engagementRatePerPost, 8.25);
    assert.equal(body.analytics.topPosts[0].id, "post-1");
    assert.equal(overviewCalls, 1);
  });

  it("rejects unauthenticated analytics requests without reading Instagram", async () => {
    const base = await startServer();
    const response = await fetch(`${base}/api/instagram/analytics`);
    assert.equal(response.status, 401);
    assert.equal(overviewCalls, 0);
  });

  it("returns a gateway error when the live overview read fails", async () => {
    const base = await startServer({
      async getInstagramOverview() { throw new Error("Instagram unavailable"); },
    });
    const response = await fetch(`${base}/api/instagram/analytics`, {
      headers: { "x-dashboard-password": PASSWORD },
    });
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error, "Instagram unavailable");
  });

  it("rejects incomplete overview payloads rather than inventing analytics", async () => {
    const base = await startServer({
      async getInstagramOverview() { return { profile: {}, media: {} }; },
    });
    const response = await fetch(`${base}/api/instagram/analytics`, {
      headers: { "x-dashboard-password": PASSWORD },
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /profile and media collection/);
  });
});
