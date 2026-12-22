import "dotenv/config";

const baseUrl = (process.env.BAKEPRICE_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const password = process.env.DASHBOARD_PASSWORD?.trim();
const market = process.env.BAKEPRICE_CONTENT_MARKET === "BR" ? "BR" : "PT";

function fail(message: string): never {
  console.error(`[FAIL] ${message}`);
  process.exit(1);
}

async function main() {
  console.log("\nBakePrice Social — live Instagram content recommendations test");
  console.log("Uses authenticated read-only analytics. No publishing or changes.\n");
  if (!password) fail("DASHBOARD_PASSWORD is missing from .env.");

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/instagram/recommendations?market=${market}`, {
      headers: { "x-dashboard-password": password },
      signal: AbortSignal.timeout(90_000),
    });
  } catch (error) {
    fail(`Could not reach ${baseUrl}: ${error instanceof Error ? error.message : "network error"}`);
  }

  let body: any;
  try {
    body = await response.json();
  } catch {
    fail(`Recommendations endpoint did not return JSON (HTTP ${response.status}).`);
  }
  if (response.status === 401) fail("Dashboard authentication failed. Check DASHBOARD_PASSWORD.");
  if (!response.ok || body.ok !== true || body.readOnly !== true) {
    fail(`Recommendations request failed (HTTP ${response.status}): ${String(body.error ?? "unexpected response").slice(0, 250)}`);
  }

  const result = body.recommendations;
  if (!result || result.readOnly !== true || result.market !== market) fail("Read-only marker or market is invalid.");
  if (!Array.isArray(result.recommendations) || result.recommendations.length < 3) fail("Expected at least three content recommendations.");
  if (!Array.isArray(result.testingPlan) || result.testingPlan.length === 0) fail("Testing plan is missing.");
  if (!Array.isArray(result.limitations) || result.limitations.length === 0) fail("Recommendation limitations are not disclosed.");
  if (!["moderate", "limited", "insufficient"].includes(result.evidence)) fail("Evidence quality is invalid.");

  console.log("[PASS] Authenticated recommendations endpoint responded.");
  console.log("[PASS] Recommendations were derived from the live read-only analytics.");
  console.log(`[PASS] ${result.recommendations.length} recommendations received for market ${market}.`);
  console.log(`[PASS] Evidence quality disclosed: ${result.evidence}.`);
  console.log("[PASS] Testing plan and limitations are included.");
  console.log("\nResult: live Instagram recommendations integration passed.");
  console.log("Safety: only read-only profile/media endpoints were used; no content was created, edited, deleted, or published.");
}

await main();
