import "dotenv/config";
import assert from "node:assert/strict";

const baseUrl = process.env.BAKEPRICE_API_URL ?? "http://localhost:3000";
const password = process.env.DASHBOARD_PASSWORD;

async function main() {
  console.log("\nBakePrice Social — SQLite editorial workflow integration test");
  assert.ok(password, "DASHBOARD_PASSWORD must be set in .env");

  const headers = {
    "x-dashboard-password": password!,
    "content-type": "application/json",
  };

  const planResponse = await fetch(`${baseUrl}/api/editorial/plan?market=PT`, { headers });
  assert.equal(planResponse.status, 200);
  const plan = await planResponse.json() as any;
  const runId = Date.now();

  // Unique IDs keep this integration run isolated from real editorial drafts.
  const isolatedDrafts = plan.plan.drafts.map((draft: any, index: number) => ({
    ...draft,
    id: `${plan.plan.week}-integration-${runId}-${index + 1}`,
  }));

  const saveResponse = await fetch(`${baseUrl}/api/editorial/drafts`, {
    method: "POST",
    headers,
    body: JSON.stringify({ drafts: isolatedDrafts, week: plan.plan.week, market: "PT" }),
  });
  assert.equal(saveResponse.status, 201);
  const saved = await saveResponse.json() as any;
  assert.equal(saved.drafts.length, 5);
  assert.ok(saved.drafts.every((item: any) => item.status === "draft" && item.publicationEnabled === false));

  const id = saved.drafts[0].id;
  const editResponse = await fetch(`${baseUrl}/api/editorial/drafts/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ caption: "Integração: legenda editada" }),
  });
  assert.equal(editResponse.status, 200);
  const edit = await editResponse.json() as any;
  assert.equal(edit.draft.caption, "Integração: legenda editada");

  const rejectResponse = await fetch(`${baseUrl}/api/editorial/drafts/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    headers,
    body: JSON.stringify({ note: "Teste local de rejeição" }),
  });
  assert.equal(rejectResponse.status, 200);

  const historyResponse = await fetch(`${baseUrl}/api/editorial/drafts/${encodeURIComponent(id)}/history`, { headers });
  assert.equal(historyResponse.status, 200);
  const history = await historyResponse.json() as any;
  assert.ok(history.events.some((event: any) => event.action === "edited"));
  assert.ok(history.events.some((event: any) => event.action === "rejected"));

  const approvedId = saved.drafts[1].id;
  const approval = await fetch(`${baseUrl}/api/editorial/drafts/${encodeURIComponent(approvedId)}/approve`, {
    method: "POST",
    headers,
    body: JSON.stringify({ note: "Aprovação local de integração" }),
  });
  assert.equal(approval.status, 200);
  const approved = await approval.json() as any;
  assert.equal(approved.draft.status, "approved");
  assert.equal(approved.draft.publicationEnabled, false);

  const listResponse = await fetch(`${baseUrl}/api/editorial/drafts`, { headers });
  assert.equal(listResponse.status, 200);

  console.log("[PASS] Five drafts saved to the local SQLite database.");
  console.log("[PASS] Caption edit and revision history persisted.");
  console.log("[PASS] Rejection and approval decisions persisted locally.");
  console.log("[PASS] Approval does not enable Instagram publication; no Instagram write endpoint was called.");
  console.log("\nResult: SQLite editorial workflow integration passed.");
}

main().catch((error) => {
  console.error("[FAIL]", error instanceof Error ? error.message : "Unknown failure");
  process.exitCode = 1;
});
