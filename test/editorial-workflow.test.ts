import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp, type InstagramServices } from "../src/app.js";

const password = "editorial-unit-secret";
const services: InstagramServices = {
  async getInstagramConnectionDiagnostics() { return {}; },
  async getInstagramSessionStatus() { return {}; },
  async listInstagramTools() { return []; },
  async getInstagramReadToolSchemas() { return []; },
  async getInstagramProfile() { return {}; },
  async getInstagramRecentMedia() { return { data: [] }; },
  async getInstagramOverview() { return { profile: {}, media: { data: [] } }; },
};
const servers: Server[] = [];

async function start() {
  const server = createApp(services, password).listen(0);
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
async function request(base: string, path: string, method = "GET", body?: unknown, auth = true) {
  const headers = new Headers({ "content-type": "application/json" });
  if (auth) headers.set("x-dashboard-password", password);
  return fetch(base + path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
function drafts(week: string, market: "PT" | "BR", suffix: string) {
  return [1, 2].map((n) => ({
    id: `${week}-feed-${suffix}-${n}`, date: n === 1 ? "2026-12-21" : "2026-12-22",
    channel: "feed", format: "Carrossel", theme: `Custos ${n}`, caption: `Legenda ${n}`,
  }));
}
afterEach(async () => {
  await Promise.all(servers.splice(0).map(server =>
    new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  ));
});

describe("SQLite editorial draft API", () => {
  it("requires dashboard authentication before listing or changing drafts", async () => {
    const base = await start();
    assert.equal((await request(base, "/api/editorial/drafts", "GET", undefined, false)).status, 401);
    assert.equal((await request(base, "/api/editorial/drafts", "POST", {
      market: "PT", week: "2026-W52", drafts: drafts("2026-W52", "PT", "unauth"),
    }, false)).status, 401);
  });

  it("persists drafts, makes duplicate saves idempotent and isolates markets", async () => {
    const base = await start();
    const pt = drafts("2026-W52", "PT", "pt");
    const br = drafts("2026-W52", "BR", "br");
    const savePt = await request(base, "/api/editorial/drafts", "POST", { market: "PT", week: "2026-W52", drafts: pt });
    assert.equal(savePt.status, 201);
    const repeated = await request(base, "/api/editorial/drafts", "POST", { market: "PT", week: "2026-W52", drafts: pt });
    assert.equal(repeated.status, 201);
    assert.equal((await repeated.json() as any).drafts.length, 2);
    const saveBr = await request(base, "/api/editorial/drafts", "POST", { market: "BR", week: "2026-W52", drafts: br });
    assert.equal(saveBr.status, 201);
    const listPt = await request(base, "/api/editorial/drafts?market=PT&week=2026-W52");
    const ptBody = await listPt.json() as any;
    assert.equal(ptBody.drafts.length, 2);
    assert.ok(ptBody.drafts.every((draft: any) => draft.market === "PT" && draft.publicationEnabled === false));
    const listBr = await request(base, "/api/editorial/drafts?market=BR&week=2026-W52");
    assert.ok((await listBr.json() as any).drafts.every((draft: any) => draft.market === "BR"));
  });

  it("records caption revisions and keeps the full audit history", async () => {
    const base = await start();
    const [draft] = drafts("2026-W52", "PT", "edit");
    await request(base, "/api/editorial/drafts", "POST", { market: "PT", week: "2026-W52", drafts: [draft] });
    const edit = await request(base, `/api/editorial/drafts/${draft.id}`, "PUT", { caption: "Legenda revista" });
    assert.equal(edit.status, 200);
    assert.equal((await edit.json() as any).draft.caption, "Legenda revista");
    const history = await request(base, `/api/editorial/drafts/${draft.id}/history`);
    const events = (await history.json() as any).events;
    assert.ok(events.some((event: any) => event.action === "created"));
    assert.ok(events.some((event: any) => event.action === "edited" && event.previousCaption === "Legenda 1" && event.newCaption === "Legenda revista"));
  });

  it("allows local approval but locks the approved draft against edits and rejection", async () => {
    const base = await start();
    const [draft] = drafts("2026-W52", "PT", "approve");
    await request(base, "/api/editorial/drafts", "POST", { market: "PT", week: "2026-W52", drafts: [draft] });
    const approval = await request(base, `/api/editorial/drafts/${draft.id}/approve`, "POST", { note: "Revisto" });
    const approved = (await approval.json() as any).draft;
    assert.equal(approved.status, "approved");
    assert.equal(approved.approved, true);
    assert.equal(approved.publicationEnabled, false);
    assert.equal((await request(base, `/api/editorial/drafts/${draft.id}`, "PUT", { caption: "Alteração" })).status, 409);
    assert.equal((await request(base, `/api/editorial/drafts/${draft.id}/reject`, "POST", {})).status, 409);
  });

  it("allows rejected drafts to be revised and returns them to draft status", async () => {
    const base = await start();
    const [draft] = drafts("2026-W52", "PT", "reject");
    await request(base, "/api/editorial/drafts", "POST", { market: "PT", week: "2026-W52", drafts: [draft] });
    assert.equal((await request(base, `/api/editorial/drafts/${draft.id}/reject`, "POST", { note: "Rever CTA" })).status, 200);
    const edit = await request(base, `/api/editorial/drafts/${draft.id}`, "PUT", { caption: "Nova versão" });
    assert.equal((await edit.json() as any).draft.status, "draft");
  });

  it("rejects malformed weeks, cross-week IDs and invalid captions", async () => {
    const base = await start();
    assert.equal((await request(base, "/api/editorial/drafts", "POST", {
      market: "PT", week: "2026-W99", drafts: drafts("2026-W99", "PT", "bad"),
    })).status, 400);
    assert.equal((await request(base, "/api/editorial/drafts", "POST", {
      market: "PT", week: "2026-W52", drafts: drafts("2026-W51", "PT", "wrong"),
    })).status, 400);
    const [draft] = drafts("2026-W52", "PT", "invalid");
    await request(base, "/api/editorial/drafts", "POST", { market: "PT", week: "2026-W52", drafts: [draft] });
    assert.equal((await request(base, `/api/editorial/drafts/${draft.id}`, "PUT", { caption: " " })).status, 400);
  });
});
