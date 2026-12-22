import "dotenv/config";

const baseUrl = (process.env.BAKEPRICE_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const password = process.env.DASHBOARD_PASSWORD?.trim();

function fail(message: string): never {
  console.error(`[FAIL] ${message}`);
  process.exit(1);
}

async function main() {
  console.log("\nBakePrice Social — live Instagram analytics integration test");
  console.log("Reads recent profile/media data and derives metrics. No publishing or changes.\n");
  if (!password) fail("DASHBOARD_PASSWORD is missing from .env.");

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/instagram/analytics`, {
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
    fail(`Analytics endpoint did not return JSON (HTTP ${response.status}).`);
  }
  if (response.status === 401) fail("Dashboard authentication failed. Check DASHBOARD_PASSWORD.");
  if (!response.ok || body.ok !== true || body.readOnly !== true) {
    fail(`Analytics request failed (HTTP ${response.status}): ${String(body.error ?? "unexpected response").slice(0, 250)}`);
  }

  const analytics = body.analytics;
  if (!analytics || analytics.readOnly !== true || analytics.source !== "recent_media") {
    fail("Analytics payload is missing its read-only/source markers.");
  }
  if (!Number.isInteger(analytics.postCount) || analytics.postCount < 0) {
    fail("Analytics payload contains an invalid post count.");
  }
  if (!analytics.totals || !["likes", "comments", "interactions"].every((key) =>
    typeof analytics.totals[key] === "number" && Number.isFinite(analytics.totals[key]) && analytics.totals[key] >= 0
  )) {
    fail("Analytics payload contains invalid interaction totals.");
  }
  if (!Number.isInteger(analytics.measuredPostCount) || analytics.measuredPostCount < 0 || analytics.measuredPostCount > analytics.postCount) {
    fail("Analytics payload contains an invalid measured-post count.");
  }
  if (!("metricsCoveragePercent" in analytics) || (analytics.metricsCoveragePercent !== null && (typeof analytics.metricsCoveragePercent !== "number" || analytics.metricsCoveragePercent < 0 || analytics.metricsCoveragePercent > 100))) {
    fail("Analytics payload contains an invalid metrics-coverage percentage.");
  }
  if (!analytics.averages || !("interactionsPerMeasuredPost" in analytics.averages)) {
    fail("Analytics payload is missing average interaction metrics.");
  }
  if (!Array.isArray(analytics.topPosts) || !analytics.mediaTypeCounts || typeof analytics.mediaTypeCounts !== "object") {
    fail("Analytics payload is missing top posts or media-type breakdown.");
  }
  if (!Array.isArray(analytics.limitations) || analytics.limitations.length === 0) {
    fail("Analytics payload must disclose the limits of recent-media estimates.");
  }

  console.log("[PASS] Authenticated analytics endpoint responded.");
  console.log("[PASS] Read-only source and safety markers confirmed.");
  console.log(`[PASS] Analytics calculated for ${analytics.postCount} recent post(s).`);
  console.log(`[PASS] Metrics coverage: ${analytics.measuredPostCount}/${analytics.postCount} posts (${analytics.metricsCoveragePercent === null ? "not available" : `${analytics.metricsCoveragePercent.toFixed(1)}%`}).`);
  if (analytics.postCount > 0 && analytics.measuredPostCount === 0) {
    console.log("[WARN] Instagram returned no per-post like/comment counts. Check the live media-tool schema and permissions; analytics will not treat missing values as zero.");
  }
  console.log("[PASS] Interaction totals, averages, top posts and media-type breakdown received.");
  console.log("[PASS] Analytics limitations are disclosed.");
  console.log("\nResult: live Instagram analytics integration passed.");
  console.log("Safety: only read-only profile/media endpoints were used; no content was created, edited, deleted, or published.");
}

await main();
