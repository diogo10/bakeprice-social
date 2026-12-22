import "dotenv/config";
import {
  getInstagramConnectionDiagnostics,
  getInstagramSessionStatus,
  listInstagramTools,
} from "../src/composio.js";

type Check = { name: string; ok: boolean; detail: string };

const checks: Check[] = [];

function record(name: string, ok: boolean, detail: string) {
  checks.push({ name, ok, detail });
  const marker = ok ? "PASS" : "FAIL";
  console.log(`[${marker}] ${name}: ${detail}`);
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is missing from .env`);
  return value;
}

function collectToolNames(value: unknown, found = new Set<string>()): string[] {
  if (!value || typeof value !== "object") return [...found];

  if (Array.isArray(value)) {
    for (const item of value) collectToolNames(item, found);
    return [...found];
  }

  const record = value as Record<string, unknown>;
  for (const key of ["slug", "toolSlug", "tool_slug", "name"]) {
    const candidate = record[key];
    if (
      typeof candidate === "string" &&
      /instagram/i.test(candidate) &&
      candidate.length < 180
    ) {
      found.add(candidate);
    }
  }

  for (const [key, child] of Object.entries(record)) {
    if (/schema|input|output|description|documentation/i.test(key)) continue;
    collectToolNames(child, found);
  }

  return [...found];
}

async function main() {
  console.log("\\nBakePrice Social — Composio integration checks");
  console.log("Read-only checks only. No Instagram media will be created or published.\\n");

  try {
    requiredEnv("COMPOSIO_API_KEY");
    requiredEnv("COMPOSIO_USER_ID");
    const connectedAccountId = requiredEnv("COMPOSIO_CONNECTED_ACCOUNT_ID");
    record("Environment configuration", true, "Required Composio variables are present.");

    const connection = await getInstagramConnectionDiagnostics();
    const accountIdMatches = connection.connectedAccountId === connectedAccountId;
    record(
      "Connected account lookup",
      accountIdMatches,
      accountIdMatches
        ? "The configured connected account was found."
        : "The returned connected account ID does not match .env.",
    );

    const active = String(connection.status).toUpperCase() === "ACTIVE";
    record(
      "Connected account status",
      active,
      active ? "Composio reports ACTIVE." : `Composio reports ${String(connection.status)}.`,
    );

    const toolkitMatches = String(connection.toolkit).toLowerCase() === "instagram";
    record(
      "Connected account toolkit",
      toolkitMatches,
      toolkitMatches ? "The connection belongs to Instagram." : "The connection is not identified as Instagram.",
    );

    const session = await getInstagramSessionStatus();
    record(
      "Instagram session access",
      session.connected,
      session.connected ? "The Composio session sees an active Instagram connection." : "The session does not see an active Instagram connection.",
    );

    const sessionAccountId = session.toolkit?.accountId;
    const sessionAccountMatches = !sessionAccountId || sessionAccountId === connectedAccountId;
    record(
      "Session account consistency",
      sessionAccountMatches,
      sessionAccountMatches ? "The session account matches the configured account (or the SDK omitted its ID)." : "The session is using a different connected account.",
    );

    const tools = await listInstagramTools();
    const names = collectToolNames(tools);
    const hasInstagramTools = names.length > 0;
    record(
      "Instagram tool discovery",
      hasInstagramTools,
      hasInstagramTools
        ? `Discovered ${names.length} Instagram tool name(s).`
        : "The search returned no recognizable Instagram tool names. Check the Composio tool search result.",
    );

    const readTools = names.filter((name) => /profile|media|insight|account/i.test(name));
    console.log("\\nDiscovered Instagram tools:");
    if (names.length === 0) console.log("- No tool names could be extracted from the response.");
    for (const name of names.slice(0, 30)) console.log(`- ${name}`);
    if (readTools.length > 0) {
      console.log(`\\nPotential profile/media/insights tools: ${readTools.length}`);
    }

  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    record("Integration execution", false, message);
  }

  const passed = checks.filter((check) => check.ok).length;
  const failed = checks.length - passed;
  console.log(`\\nResult: ${passed}/${checks.length} checks passed; ${failed} failed.`);
  console.log("Safety: this script performs read-only Composio requests; it does not execute Instagram actions.");

  if (failed > 0) process.exitCode = 1;
}

await main();
