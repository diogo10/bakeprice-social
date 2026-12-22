import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp, type InstagramServices } from "../src/app.js";

const PASSWORD = "unit-test-dashboard-secret";
const calls = { connection: 0, session: 0, tools: 0, schemas: 0, profile: 0, media: 0, overview: 0 };

const fakeServices: InstagramServices = {
  async getInstagramConnectionDiagnostics() {
    calls.connection += 1;
    return {
      connectedAccountId: "ca_test",
      status: "ACTIVE",
      toolkit: "instagram",
    };
  },
  async getInstagramSessionStatus() {
    calls.session += 1;
    return { connected: true, toolkit: { slug: "instagram", isActive: true } };
  },
  async listInstagramTools() {
    calls.tools += 1;
    return [{ slug: "INSTAGRAM_GET_PROFILE" }];
  },
  async getInstagramReadToolSchemas() {
    calls.schemas += 1;
    return [
      { toolSlug: "INSTAGRAM_GET_USER_INFO", inputSchema: { type: "object" } },
      { toolSlug: "INSTAGRAM_GET_IG_USER_MEDIA", inputSchema: { type: "object" } },
    ];
  },
  async getInstagramProfile(arguments_) {
    calls.profile += 1;
    return { username: "bakepriceofficial", ...arguments_ };
  },
  async getInstagramRecentMedia(arguments_) {
    calls.media += 1;
    return { data: [{ id: "media_1", caption: "BakePrice" }], ...arguments_ };
  },
  async getInstagramOverview() {
    calls.overview += 1;
    return {
      readOnly: true,
      profile: { username: "bakepriceofficial", followers_count: 1200 },
      media: { data: [{ id: "media_1", caption: "BakePrice", timestamp: "2026-12-20T10:00:00+0000" }] },
    };
  },
};

const servers: Server[] = [];

async function startServer(
  password: string | undefined = PASSWORD,
  services: InstagramServices = fakeServices,
) {
  const server = createApp(services, password).listen(0);
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}`;
}

async function authenticatedFetch(url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("x-dashboard-password", PASSWORD);
  return fetch(url, { ...init, headers });
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        ),
    ),
  );
});

describe("BakePrice Social API", () => {
  it("serves a public health check", async () => {
    const base = await startServer();
    const response = await fetch(`${base}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      ok: true,
      service: "bakeprice-social",
      version: "0.1.1",
    });
  });

  it("fails closed when the dashboard password is not configured", async () => {
    const base = await startServer("");
    const response = await fetch(`${base}/api/instagram/connection`);
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /DASHBOARD_PASSWORD/);
  });

  it("rejects missing or incorrect dashboard passwords", async () => {
    const base = await startServer();
    const missing = await fetch(`${base}/api/instagram/connection`);
    const incorrect = await fetch(`${base}/api/instagram/connection`, {
      headers: { "x-dashboard-password": "wrong" },
    });
    assert.equal(missing.status, 401);
    assert.equal(incorrect.status, 401);
  });

  it("returns read-only connection diagnostics after authentication", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(`${base}/api/instagram/connection`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      ok: true,
      connection: {
        connectedAccountId: "ca_test",
        status: "ACTIVE",
        toolkit: "instagram",
      },
    });
    assert.equal(calls.connection, 1);
  });

  it("returns the Instagram session status", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(`${base}/api/instagram/session`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.session.connected, true);
    assert.equal(calls.session, 1);
  });

  it("lists available Instagram tools without executing them", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(`${base}/api/instagram/tools`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.tools[0].slug, "INSTAGRAM_GET_PROFILE");
    assert.equal(calls.tools, 1);
  });

  it("returns read-only Instagram input schemas without executing tools", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(
      `${base}/api/instagram/read-tools/schemas`,
    );
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.readOnly, true);
    assert.equal(body.schemas.length, 2);
    assert.equal(body.schemas[0].toolSlug, "INSTAGRAM_GET_USER_INFO");
    assert.match(body.message, /no Instagram tool was executed/i);
    assert.equal(calls.schemas, 1);
  });

  it("reads the authenticated Instagram profile through the read-only service", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(`${base}/api/instagram/profile/read`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ arguments: { fields: "username,followers_count" } }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.readOnly, true);
    assert.equal(body.profile.username, "bakepriceofficial");
    assert.equal(body.profile.fields, "username,followers_count");
    assert.equal(calls.profile, 1);
  });

  it("reads recent Instagram media through the read-only service", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(`${base}/api/instagram/media/read`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ arguments: { limit: 10 } }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.readOnly, true);
    assert.equal(body.media.data[0].id, "media_1");
    assert.equal(body.media.limit, 10);
    assert.equal(calls.media, 1);
  });

  it("rejects non-object arguments for Instagram profile and media reads", async () => {
    const base = await startServer();
    const profileBefore = calls.profile;
    const mediaBefore = calls.media;
    const profile = await authenticatedFetch(`${base}/api/instagram/profile/read`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ arguments: "not-an-object" }),
    });
    const media = await authenticatedFetch(`${base}/api/instagram/media/read`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ arguments: ["not", "an", "object"] }),
    });
    assert.equal(profile.status, 400);
    assert.equal(media.status, 400);
    assert.equal(calls.profile, profileBefore);
    assert.equal(calls.media, mediaBefore);
  });

  it("returns gateway errors when live profile or media reads fail", async () => {
    const failingServices: InstagramServices = {
      ...fakeServices,
      async getInstagramProfile() {
        throw new Error("Profile read failed");
      },
      async getInstagramRecentMedia() {
        throw new Error("Media read failed");
      },
    };
    const base = await startServer(PASSWORD, failingServices);
    const profile = await authenticatedFetch(`${base}/api/instagram/profile/read`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ arguments: {} }),
    });
    const media = await authenticatedFetch(`${base}/api/instagram/media/read`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ arguments: {} }),
    });
    assert.equal(profile.status, 502);
    assert.equal((await profile.json()).error, "Profile read failed");
    assert.equal(media.status, 502);
    assert.equal((await media.json()).error, "Media read failed");
  });

  it("rejects unauthenticated Instagram profile and media reads", async () => {
    const base = await startServer();
    const profileCallsBefore = calls.profile;
    const mediaCallsBefore = calls.media;
    const profile = await fetch(`${base}/api/instagram/profile/read`, { method: "POST" });
    const media = await fetch(`${base}/api/instagram/media/read`, { method: "POST" });
    assert.equal(profile.status, 401);
    assert.equal(media.status, 401);
    assert.equal(calls.profile, profileCallsBefore, "profile service must not run before authentication");
    assert.equal(calls.media, mediaCallsBefore, "media service must not run before authentication");
  });

  it("returns gateway errors when Instagram read calls fail", async () => {
    const failingServices: InstagramServices = {
      ...fakeServices,
      async getInstagramProfile() { throw new Error("Profile read failed"); },
      async getInstagramRecentMedia() { throw new Error("Media read failed"); },
    };
    const base = await startServer(PASSWORD, failingServices);
    const profile = await authenticatedFetch(`${base}/api/instagram/profile/read`, { method: "POST" });
    const media = await authenticatedFetch(`${base}/api/instagram/media/read`, { method: "POST" });
    assert.equal(profile.status, 502);
    assert.equal(media.status, 502);
  });

  it("protects the Instagram read-tools schema endpoint", async () => {
    const base = await startServer();
    const response = await fetch(`${base}/api/instagram/read-tools/schemas`);
    assert.equal(response.status, 401);
    assert.equal(calls.schemas, 1, "service must not run before authentication");
  });

  it("returns a gateway error when Composio schema discovery fails", async () => {
    const failingServices: InstagramServices = {
      ...fakeServices,
      async getInstagramReadToolSchemas() {
        throw new Error("Composio schema lookup failed");
      },
    };
    const base = await startServer(PASSWORD, failingServices);
    const response = await authenticatedFetch(
      `${base}/api/instagram/read-tools/schemas`,
    );
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), {
      ok: false,
      error: "Composio schema lookup failed",
    });
  });

  it("does not return schemas for tools outside the read-only contract", async () => {
    const safeSchemas = [
      { toolSlug: "INSTAGRAM_GET_USER_INFO", inputSchema: { type: "object" } },
      { toolSlug: "INSTAGRAM_GET_IG_USER_MEDIA", inputSchema: { type: "object" } },
    ];
    const safeServices: InstagramServices = {
      ...fakeServices,
      async getInstagramReadToolSchemas() {
        return safeSchemas;
      },
    };
    const base = await startServer(PASSWORD, safeServices);
    const response = await authenticatedFetch(
      `${base}/api/instagram/read-tools/schemas`,
    );
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.ok(body.schemas.every((schema: { toolSlug: string }) =>
      ["INSTAGRAM_GET_USER_INFO", "INSTAGRAM_GET_IG_USER_MEDIA"].includes(schema.toolSlug)
    ));
  });

  it("returns an authenticated read-only Instagram overview", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(`${base}/api/instagram/overview`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.readOnly, true);
    assert.equal(body.overview.profile.username, "bakepriceofficial");
    assert.equal(body.overview.media.data[0].caption, "BakePrice");
    assert.equal(calls.overview, 1);
  });

  it("rejects unauthenticated overview requests without calling Composio", async () => {
    const base = await startServer();
    const before = calls.overview;
    const response = await fetch(`${base}/api/instagram/overview`);
    assert.equal(response.status, 401);
    assert.equal(calls.overview, before);
  });

  it("returns a gateway error when the overview read fails", async () => {
    const failingServices: InstagramServices = {
      ...fakeServices,
      async getInstagramOverview() { throw new Error("Overview read failed"); },
    };
    const base = await startServer(PASSWORD, failingServices);
    const response = await authenticatedFetch(`${base}/api/instagram/overview`);
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error, "Overview read failed");
  });

  it("returns authenticated read-only content recommendations for Portugal", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(`${base}/api/instagram/recommendations?market=PT`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.readOnly, true);
    assert.equal(body.recommendations.market, "PT");
    assert.equal(body.recommendations.recommendations.length, 4);
    assert.equal(calls.overview, 1);
  });

  it("rejects unauthenticated recommendations without reading Instagram", async () => {
    const base = await startServer();
    const before = calls.overview;
    const response = await fetch(`${base}/api/instagram/recommendations`);
    assert.equal(response.status, 401);
    assert.equal(calls.overview, before);
  });

  it("rejects unsupported recommendation markets", async () => {
    const base = await startServer();
    const before = calls.overview;
    const response = await authenticatedFetch(`${base}/api/instagram/recommendations?market=ES`);
    assert.equal(response.status, 400);
    assert.equal(calls.overview, before);
  });

  it("returns a gateway error when recommendation source data fails", async () => {
    const failingServices: InstagramServices = {
      ...fakeServices,
      async getInstagramOverview() { throw new Error("Recommendation source failed"); },
    };
    const base = await startServer(PASSWORD, failingServices);
    const response = await authenticatedFetch(`${base}/api/instagram/recommendations`);
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error, "Recommendation source failed");
  });

  it("validates a valid draft and applies the default image format", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(`${base}/api/drafts/validate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        caption: "Calcula os custos antes de definir o preço.",
        mediaUrl: "https://example.com/bakeprice.jpg",
        market: "PT",
      }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, "draft_validated");
    assert.equal(body.draft.format, "image");
    assert.match(body.message, /No Instagram action was executed/);
  });

  it("rejects invalid draft fields", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(`${base}/api/drafts/validate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        caption: "",
        mediaUrl: "not-a-url",
        market: "ES",
        format: "reel",
      }),
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.ok, false);
    assert.ok(body.errors.fieldErrors.caption);
    assert.ok(body.errors.fieldErrors.mediaUrl);
    assert.ok(body.errors.fieldErrors.market);
    assert.ok(body.errors.fieldErrors.format);
  });

  it("does not expose an Instagram publishing endpoint", async () => {
    const base = await startServer();
    const response = await authenticatedFetch(`${base}/api/instagram/publish`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(response.status, 404);
  });

  it("converts integration failures into a gateway error", async () => {
    const failingServices: InstagramServices = {
      ...fakeServices,
      async getInstagramConnectionDiagnostics() {
        throw new Error("Composio unavailable");
      },
    };
    const base = await startServer(PASSWORD, failingServices);
    const response = await authenticatedFetch(`${base}/api/instagram/connection`);
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), {
      ok: false,
      error: "Composio unavailable",
    });
  });
});
