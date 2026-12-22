import "dotenv/config";

const baseUrl = (process.env.BAKEPRICE_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const password = process.env.DASHBOARD_PASSWORD?.trim();

function fail(message: string): never {
  console.error(`[FAIL] ${message}`);
  process.exit(1);
}

async function main() {
  console.log("\\nBakePrice Social — live Instagram overview integration test");
  console.log("Reads the authenticated profile and recent media only. No publishing or changes.\\n");
  if (!password) fail("DASHBOARD_PASSWORD is missing from .env.");

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/instagram/overview`, {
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
    fail(`Overview endpoint did not return JSON (HTTP ${response.status}).`);
  }
  if (response.status === 401) fail("Dashboard authentication failed. Check DASHBOARD_PASSWORD.");
  if (!response.ok || body.ok !== true || body.readOnly !== true) {
    fail(`Overview request failed (HTTP ${response.status}): ${String(body.error ?? "unexpected response").slice(0, 250)}`);
  }

  const overview = body.overview;
  if (!overview || overview.readOnly !== true || !overview.profile || !overview.media) {
    fail("Overview response is missing profile/media data or read-only marker.");
  }
  const media = Array.isArray(overview.media.data)
    ? overview.media.data
    : Array.isArray(overview.media.items)
      ? overview.media.items
      : undefined;
  if (!media) fail("Media response did not contain a recognized data/items array.");

  console.log("[PASS] Authenticated overview endpoint responded.");
  console.log("[PASS] Profile object received.");
  console.log(`[PASS] Recent media collection received (${media.length} item(s)).`);
  console.log("[PASS] API marked the result read-only.");
  console.log("\\nResult: live profile and recent-media overview passed.");
  console.log("Safety: only the two allow-listed read tools are used; no content is created, edited, deleted, or published.");
}

await main();
