import assert from "node:assert/strict";
import { once } from "node:events";
import { describe, it } from "node:test";
import { createApp, type InstagramServices } from "../src/app.js";
import { createSqliteInstagramEngagementStore } from "../src/instagram-engagement.js";

const password = "test-dashboard-password";
const services: InstagramServices = {
  async getInstagramConnectionDiagnostics() { return {}; },
  async getInstagramSessionStatus() { return {}; },
  async listInstagramTools() { return []; },
  async getInstagramReadToolSchemas() { return []; },
  async getInstagramProfile() { return {}; },
  async getInstagramRecentMedia() { return {}; },
  async getInstagramOverview() { return { profile: {}, media: { data: [] } }; },
};

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const store = createSqliteInstagramEngagementStore(":memory:");
  const app = createApp(services, password, undefined, undefined, store);
  const server = app.listen(0);
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Server did not bind to a TCP port.");
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    store.close();
  }
}

describe("Instagram engagement queue API", () => {
  it("requires dashboard authentication", async () => {
    await withServer(async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/instagram/engagement/queue`);
      assert.equal(response.status, 401);
    });
  });

  it("validates Instagram URLs, deduplicates entries and records manual status", async () => {
    await withServer(async (baseUrl) => {
      const headers = { "content-type": "application/json", "x-dashboard-password": password };
      const invalid = await fetch(`${baseUrl}/api/instagram/engagement/queue`, {
        method: "POST", headers,
        body: JSON.stringify({ username: "bakery", postUrl: "https://example.com/post/1" }),
      });
      assert.equal(invalid.status, 400);

      const payload = { username: "@bakery", postUrl: "https://www.instagram.com/p/ABC123/", note: "Receita" };
      const first = await fetch(`${baseUrl}/api/instagram/engagement/queue`, {
        method: "POST", headers, body: JSON.stringify(payload),
      });
      const firstBody = await first.json() as any;
      assert.equal(first.status, 201);
      assert.equal(firstBody.item.username, "bakery");

      const duplicate = await fetch(`${baseUrl}/api/instagram/engagement/queue`, {
        method: "POST", headers, body: JSON.stringify(payload),
      });
      const duplicateBody = await duplicate.json() as any;
      assert.equal(duplicate.status, 201);
      assert.equal(duplicateBody.item.id, firstBody.item.id);

      const update = await fetch(`${baseUrl}/api/instagram/engagement/queue/${firstBody.item.id}`, {
        method: "PATCH", headers, body: JSON.stringify({ status: "liked" }),
      });
      const updateBody = await update.json() as any;
      assert.equal(update.status, 200);
      assert.equal(updateBody.item.status, "liked");

      const list = await fetch(`${baseUrl}/api/instagram/engagement/queue?status=liked`, {
        headers: { "x-dashboard-password": password },
      });
      const listBody = await list.json() as any;
      assert.equal(list.status, 200);
      assert.equal(listBody.items.length, 1);
      assert.equal(listBody.items[0].id, firstBody.item.id);
    });
  });
});
