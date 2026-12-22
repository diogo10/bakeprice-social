import "dotenv/config";

const baseUrl = (process.env.BAKEPRICE_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const password = process.env.DASHBOARD_PASSWORD?.trim();
function fail(message: string): never {
  console.error(`[FAIL] ${message}`);
  process.exit(1);
}
async function get(path: string, method = "GET") {
  return fetch(`${baseUrl}${path}`, {
    method, headers: { "x-dashboard-password": password! },
    signal: AbortSignal.timeout(90_000),
  });
}
async function main() {
  console.log("\\nBakePrice Social — live Instagram performance/history integration test");
  console.log("Reads Instagram data, compares performance and captures one weekly aggregate snapshot. No publishing or changes.\\n");
  if (!password) fail("DASHBOARD_PASSWORD is missing from .env.");
  let comparisonResponse: Response;
  try {
    comparisonResponse = await get("/api/instagram/performance-comparison");
  } catch (error) {
    fail(`Could not reach ${baseUrl}: ${error instanceof Error ? error.message : "network error"}`);
  }
  const comparisonBody = await comparisonResponse.json() as any;
  if (!comparisonResponse.ok || comparisonBody.ok !== true || comparisonBody.readOnly !== true) {
    fail(`Performance comparison failed (HTTP ${comparisonResponse.status}).`);
  }
  const comparison = comparisonBody.comparison;
  if (!comparison?.sample || !Array.isArray(comparison.mediaTypePerformance) || !Array.isArray(comparison.themePerformance) || !Array.isArray(comparison.limitations)) {
    fail("Comparison response is missing format/theme results or limitations.");
  }
  console.log("[PASS] Live format and caption-theme comparison received.");
  console.log(`[PASS] ${comparison.sample.measuredPostCount}/${comparison.sample.postCount} posts have metrics.`);

  let capture: Response;
  try {
    capture = await get("/api/instagram/snapshots/capture", "POST");
  } catch (error) {
    fail(`Weekly snapshot capture failed: ${error instanceof Error ? error.message : "network error"}`);
  }
  const captureBody = await capture.json() as any;
  if (!capture.ok || captureBody.ok !== true || captureBody.readOnly !== true || !captureBody.snapshot?.week) {
    fail(`Snapshot capture failed (HTTP ${capture.status}).`);
  }
  console.log(`[PASS] Weekly snapshot endpoint responded for ${captureBody.snapshot.week}.`);

  const duplicateResponse = await get("/api/instagram/snapshots/capture", "POST");
  const duplicateBody = await duplicateResponse.json() as any;
  if (!duplicateResponse.ok || duplicateBody.created !== false) {
    fail("A second capture in the same week was not safely deduplicated.");
  }
  console.log("[PASS] Duplicate capture in the same ISO week was prevented.");

  const historyResponse = await get("/api/instagram/snapshots");
  const historyBody = await historyResponse.json() as any;
  if (!historyResponse.ok || historyBody.ok !== true || historyBody.readOnly !== true || !historyBody.history?.current) {
    fail("Snapshot history endpoint did not return the saved weekly snapshot.");
  }
  if (!Number.isInteger(historyBody.history.snapshotCount) || historyBody.history.snapshotCount < 1) {
    fail("Snapshot history count is invalid.");
  }
  console.log(`[PASS] Weekly history returned ${historyBody.history.snapshotCount} snapshot(s).`);
  console.log(`[PASS] Week-over-week comparison: ${historyBody.history.changes ? "available" : "waiting for a second week"}.`);
  console.log("\\nResult: live Instagram comparison and weekly-history integration passed.");
  console.log("Safety: only read-only Instagram profile/media endpoints were used; the local app stored aggregate metrics only. No Instagram content was created, edited, deleted, or published.");
}
await main();
