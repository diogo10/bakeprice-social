import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp, type InstagramServices } from "../src/app.js";

const password = "editorial-test-secret";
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
      profile: { username: "bakepriceofficial", followers_count: 1000 },
      media: { data: [
        { id: "p1", caption: "Como calcular o preço e a margem", media_type: "CAROUSEL", like_count: 20, comments_count: 3 },
        { id: "p2", caption: "Ficha técnica e custos da receita", media_type: "VIDEO", like_count: 12, comments_count: 2 },
      ] },
    };
  },
};

const servers: Server[] = [];
async function start(passwordValue: string | undefined = password) {
  const server = createApp(services, passwordValue).listen(0);
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) =>
    server.close((error) => error ? reject(error) : resolve()))));
});

describe("editorial planning API", () => {
  it("requires the dashboard password", async () => {
    const base = await start();
    const response = await fetch(`${base}/api/editorial/plan`);
    assert.equal(response.status, 401);
    assert.equal(overviewCalls, 0);
  });

  it("fails closed when no dashboard password is configured", async () => {
    const base = await start("");
    const response = await fetch(`${base}/api/editorial/plan`);
    assert.equal(response.status, 503);
    assert.equal(overviewCalls, 0);
  });

  it("rejects unsupported markets and malformed ISO weeks", async () => {
    const base = await start();
    const headers = { "x-dashboard-password": password };
    assert.equal((await fetch(`${base}/api/editorial/plan?market=ES`, { headers })).status, 400);
    assert.equal((await fetch(`${base}/api/editorial/plan?week=2026-52`, { headers })).status, 400);
    assert.equal(overviewCalls, 0);
  });

  it("returns five chronological, localized drafts without enabling publication", async () => {
    const base = await start();
    const response = await fetch(`${base}/api/editorial/plan?market=BR&week=2026-W52`, {
      headers: { "x-dashboard-password": password },
    });
    assert.equal(response.status, 200);
    const body = await response.json() as any;
    assert.equal(body.ok, true);
    assert.equal(body.readOnly, true);
    assert.equal(body.plan.market, "BR");
    assert.equal(body.plan.week, "2026-W52");
    assert.equal(body.plan.slots.length, 5);
    assert.deepEqual(body.plan.slots.map((slot: any) => slot.date), [
      "2026-12-21", "2026-12-22", "2026-12-24", "2026-12-25", "2026-12-26",
    ]);
    assert.equal(body.plan.drafts.filter((draft: any) => draft.channel === "feed").length, 3);
    assert.equal(body.plan.drafts.filter((draft: any) => draft.channel === "stories").length, 2);
    assert.ok(body.plan.drafts.every((draft: any) => draft.approved === false && draft.publicationEnabled === false));
    assert.equal(body.plan.approvalRequired, true);
    assert.equal(overviewCalls, 1);
  });

  it("uses the default Portugal market and current ISO week when omitted", async () => {
    const base = await start();
    const response = await fetch(`${base}/api/editorial/plan`, {
      headers: { "x-dashboard-password": password },
    });
    const body = await response.json() as any;
    assert.equal(body.plan.market, "PT");
    assert.match(body.plan.week, /^\\d{4}-W\\d{2}$/);
  });
});
