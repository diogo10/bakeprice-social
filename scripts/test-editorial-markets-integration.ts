import "dotenv/config";
import assert from "node:assert/strict";
const baseUrl = process.env.BAKEPRICE_API_URL ?? "http://localhost:3000";
const password = process.env.DASHBOARD_PASSWORD;

async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(new URL(path, baseUrl), {
    ...init,
    headers: { "x-dashboard-password": password!, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  const body = await response.json() as any;
  assert.ok(response.ok, `${path}: HTTP ${response.status} — ${body.error ?? "request failed"}`);
  return body;
}

async function main() {
  console.log("\nBakePrice Social — PT/BR editorial workflow integration");
  assert.ok(password, "DASHBOARD_PASSWORD must be set in .env");
  const runId = Date.now();
  const saved: Record<"PT" | "BR", any[]> = { PT: [], BR: [] };

  for (const market of ["PT", "BR"] as const) {
    const result = await request(`/api/editorial/plan?market=${market}`);
    assert.equal(result.readOnly, true);
    assert.equal(result.plan.market, market);
    assert.equal(result.plan.slots.length, 5);
    assert.equal(result.plan.drafts.length, 5);
    assert.equal(result.plan.approvalRequired, true);
    assert.equal(result.plan.publicationEnabled, false);
    const drafts = result.plan.drafts.map((d: any, i: number) => ({
      ...d, id: `${result.plan.week}-${market}-integration-${runId}-${i + 1}`,
    }));
    const response = await request("/api/editorial/drafts", {
      method: "POST", body: JSON.stringify({ market, week: result.plan.week, drafts }),
    });
    assert.equal(response.publicationEnabled, false);
    assert.equal(response.drafts.length, 5);
    assert.ok(response.drafts.every((d: any) => d.market === market && d.status === "draft" && !d.publicationEnabled));
    saved[market] = response.drafts;
    console.log(`[PASS] ${market}: five calendar slots and localized drafts saved.`);
  }

  for (const market of ["PT", "BR"] as const) {
    const other = market === "PT" ? "BR" : "PT";
    const own = await request(`/api/editorial/drafts?market=${market}`);
    const ownIds = new Set(own.drafts.map((d: any) => d.id));
    assert.ok(saved[market].every(d => ownIds.has(d.id)));
    assert.ok(saved[other].every(d => !ownIds.has(d.id)));
  }
  console.log("[PASS] PT and BR database filters are isolated.");

  const editId = saved.PT[0].id;
  const edited = await request(`/api/editorial/drafts/${encodeURIComponent(editId)}`, {
    method: "PUT", body: JSON.stringify({ caption: "Teste PT: legenda revista." }),
  });
  assert.equal(edited.draft.caption, "Teste PT: legenda revista.");
  const history = await request(`/api/editorial/drafts/${encodeURIComponent(editId)}/history`);
  assert.ok(history.events.some((e: any) => e.action === "edited" && e.previousCaption));

  const approved = await request(`/api/editorial/drafts/${encodeURIComponent(saved.PT[1].id)}/approve`, {
    method: "POST", body: JSON.stringify({ note: "Aprovação local de teste" }),
  });
  assert.equal(approved.draft.status, "approved");
  assert.equal(approved.draft.publicationEnabled, false);
  const rejected = await request(`/api/editorial/drafts/${encodeURIComponent(saved.BR[0].id)}/reject`, {
    method: "POST", body: JSON.stringify({ note: "Rever CTA" }),
  });
  assert.equal(rejected.draft.status, "rejected");

  const locked = await fetch(new URL(`/api/editorial/drafts/${encodeURIComponent(saved.PT[1].id)}`, baseUrl), {
    method: "PUT", headers: { "x-dashboard-password": password!, "content-type": "application/json" },
    body: JSON.stringify({ caption: "Tentativa de alterar aprovado" }),
  });
  assert.equal(locked.status, 409);
  console.log("[PASS] Edit, history, approval, rejection and approval lock verified.");
  console.log("[PASS] Approval does not publish; no Instagram write endpoint was called.");
  console.log("\nResult: bilingual editorial integration passed.");
}
main().catch(error => { console.error("[FAIL]", error instanceof Error ? error.message : "Unknown failure"); process.exitCode = 1; });
