import "dotenv/config";

const baseUrl = (process.env.BAKEPRICE_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const password = process.env.DASHBOARD_PASSWORD?.trim();

function fail(message: string): never {
  console.error(`[FAIL] ${message}`);
  process.exit(1);
}

async function main() {
  console.log("\nBakePrice Social — live Instagram schema endpoint test");
  console.log("Calls the authenticated local API and performs read-only Composio schema discovery.");
  console.log("No Instagram profile/media action is executed; nothing is published or changed.\n");

  if (!password) fail("DASHBOARD_PASSWORD is missing from .env.");

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/instagram/read-tools/schemas`, {
      method: "GET",
      headers: { "x-dashboard-password": password },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network error";
    fail(`Could not reach ${baseUrl}. Is npm run dev running? (${message})`);
  }

  if (response.status === 401) fail("Dashboard authentication failed. Check DASHBOARD_PASSWORD.");
  if (response.status === 503) fail("The server has no DASHBOARD_PASSWORD configured.");
  if (!response.ok) {
    const body = await response.text();
    fail(`Endpoint returned HTTP ${response.status}: ${body.slice(0, 500)}`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    fail("Endpoint did not return valid JSON.");
  }

  if (!payload || typeof payload !== "object") fail("Response must be a JSON object.");
  const result = payload as {
    ok?: unknown;
    readOnly?: unknown;
    message?: unknown;
    schemas?: unknown;
  };

  if (result.ok !== true) fail("Response field 'ok' is not true.");
  console.log("[PASS] Endpoint reachable and authenticated.");

  if (result.readOnly !== true) fail("Response does not confirm readOnly=true.");
  console.log("[PASS] Endpoint confirms read-only operation.");

  if (!Array.isArray(result.schemas)) fail("Response field 'schemas' is not an array.");

  const expected = [
    "INSTAGRAM_GET_USER_INFO",
    "INSTAGRAM_GET_IG_USER_MEDIA",
  ];
  const bySlug = new Map<string, Record<string, unknown>>();
  for (const item of result.schemas) {
    if (!item || typeof item !== "object") continue;
    const schema = item as Record<string, unknown>;
    if (typeof schema.toolSlug === "string") bySlug.set(schema.toolSlug, schema);
  }

  for (const slug of expected) {
    const schema = bySlug.get(slug);
    if (!schema) fail(`Required read-only tool schema is missing: ${slug}`);
    if (!schema.inputSchema || typeof schema.inputSchema !== "object") {
      fail(`Input schema is missing or incomplete for ${slug}. Check Composio tool search results.`);
    }
    console.log(`[PASS] ${slug}: input schema received.`);
  }

  if (result.message !== "Input schemas only; no Instagram tool was executed.") {
    fail("Endpoint safety message is missing or unexpected.");
  }
  console.log("[PASS] Endpoint confirms that no Instagram tool was executed.");
  console.log("\nResult: all live schema endpoint checks passed.");
  console.log("Safety: only authenticated schema metadata was requested; no Instagram media was read, created, edited, or published.");
}

await main();
