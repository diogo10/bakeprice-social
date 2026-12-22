import "dotenv/config";
import assert from "node:assert/strict";

const baseUrl = process.env.BAKEPRICE_API_URL ?? "http://localhost:3000";
const password = process.env.DASHBOARD_PASSWORD;
const market = process.env.BAKEPRICE_CONTENT_MARKET === "BR" ? "BR" : "PT";
const week = process.env.BAKEPRICE_EDITORIAL_WEEK;

async function main() {
  console.log("\nBakePrice Social — editorial calendar/drafts integration test");
  console.log("Calls the authenticated planning endpoint only. No Instagram publishing or changes.");
  assert.ok(password, "DASHBOARD_PASSWORD must be set in .env");

  const response = await fetch(`${baseUrl}/api/editorial/plan?market=${market}${week ? `&week=${encodeURIComponent(week)}` : ""}`, {
    headers: { "x-dashboard-password": password! },
  });
  assert.equal(response.status, 200, `Editorial endpoint returned HTTP ${response.status}`);
  const body = await response.json() as any;
  assert.equal(body.ok, true);
  assert.equal(body.readOnly, true);
  assert.equal(body.plan.market, market);
  assert.equal(body.plan.slots.length, 5);
  assert.equal(body.plan.drafts.length, 5);
  assert.equal(body.plan.approvalRequired, true);
  assert.equal(body.plan.publicationEnabled, false);
  assert.ok(body.plan.drafts.every((draft: any) => draft.status === "draft" && draft.approved === false));
  console.log("[PASS] Authenticated editorial plan endpoint responded.");
  console.log("[PASS] Five weekly slots and five draft captions returned.");
  console.log("[PASS] Market localization and draft approval markers confirmed.");
  console.log("[PASS] Publication remains disabled; no Instagram write endpoint was called.");
  console.log("\nResult: editorial calendar/drafts integration passed.");
}

main().catch((error) => {
  console.error("[FAIL]", error instanceof Error ? error.message : "Unknown integration failure");
  process.exitCode = 1;
});
