import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { Composio } from "@composio/core";

const logPath = resolve(
  process.env.BAKEPRICE_DIAGNOSTIC_LOG_PATH ?? "logs/instagram-publish-diagnostic.log",
);
const logLines: string[] = [];
const originalConsoleLog = console.log.bind(console);
const originalConsoleError = console.error.bind(console);

function formatLogValue(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

console.log = (...args: unknown[]) => {
  logLines.push(args.map(formatLogValue).join(" "));
};
console.error = (...args: unknown[]) => {
  logLines.push(args.map(formatLogValue).join(" "));
};

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is missing from .env.`);
  return value;
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function collectSlugs(value: unknown, found = new Set<string>()): string[] {
  if (!value || typeof value !== "object") return [...found];
  if (Array.isArray(value)) {
    for (const item of value) collectSlugs(item, found);
    return [...found];
  }
  const record = value as Record<string, unknown>;
  for (const key of ["primaryToolSlugs", "relatedToolSlugs"]) {
    const items = record[key];
    if (Array.isArray(items)) {
      for (const item of items) {
        if (typeof item === "string" && item.startsWith("INSTAGRAM_")) found.add(item);
      }
    }
  }
  for (const child of Object.values(record)) collectSlugs(child, found);
  return [...found];
}

function safeSchemaSummary(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[max-depth]";
  if (Array.isArray(value)) return value.map((item) => safeSchemaSummary(item, depth + 1));
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(record)) {
    if (/token|secret|password|credential|authorization|access.?token/i.test(key)) continue;
    result[key] = safeSchemaSummary(child, depth + 1);
  }
  return result;
}

async function persistLog(): Promise<void> {
  await mkdir(dirname(logPath), { recursive: true });
  const header = [
    "BakePrice Instagram publisher schema diagnostic",
    `Started: ${startedAt}`,
    `Finished: ${new Date().toISOString()}`,
    "Mode: read-only; no Instagram publishing actions executed",
    "",
  ];
  await writeFile(logPath, [...header, ...logLines, ""].join("\n"), "utf8");
}

const startedAt = new Date().toISOString();

async function main() {
  console.log("BakePrice — diagnóstico de schemas Instagram (read-only)");
  console.log("Não executa ferramentas Instagram nem cria/publica conteúdo.");

  const composio = new Composio({
    apiKey: required("COMPOSIO_API_KEY"),
    allowTracking: false,
  });
  const userId = required("COMPOSIO_USER_ID");
  const connectedAccountId = required("COMPOSIO_CONNECTED_ACCOUNT_ID");
  const account = object(await composio.connectedAccounts.get(connectedAccountId));
  if (String(account.status).toUpperCase() !== "ACTIVE") {
    throw new Error("A conta conectada não está ACTIVE.");
  }

  const session = await composio.sessions.create(userId, {
    toolkits: ["instagram"],
    manageConnections: false,
    sandbox: { enable: false },
    connectedAccounts: { instagram: [connectedAccountId] },
  });

  const searches = [
    { label: "profile", query: "Instagram Get User Info authenticated professional account profile username" },
    { label: "create", query: "Instagram Post IG User Media create single image media container image_url caption" },
    { label: "publish", query: "Instagram Publish IG User Media publish existing media container creation_id" },
  ];

  const allSlugs = new Set<string>();
  for (const item of searches) {
    const result = await session.search({ query: item.query, toolkits: ["instagram"] });
    for (const slug of collectSlugs(result)) allSlugs.add(slug);
    const root = object(result);
    console.log(`\n[SEARCH:${item.label}] rootKeys=${Object.keys(root).join(",")}`);
    console.log(JSON.stringify(safeSchemaSummary(result), null, 2));
  }

  const requiredSlugs = [
    "INSTAGRAM_GET_USER_INFO",
    "INSTAGRAM_POST_IG_USER_MEDIA",
    "INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH",
  ];
  const foundRequired = requiredSlugs.filter((slug) => allSlugs.has(slug));
  console.log("\n[SLUGS] encontrados:", [...allSlugs].join(", ") || "nenhum");
  console.log("[SLUGS] esperados encontrados:", foundRequired.join(", ") || "nenhum");

  if (foundRequired.length === 0) {
    throw new Error("A pesquisa não devolveu nenhum dos slugs esperados. Ver os resultados sanitizados acima.");
  }

  const schemaResult = await session.execute("COMPOSIO_GET_TOOL_SCHEMAS", {
    tool_slugs: foundRequired,
    include: ["input_schema"],
    session_id: session.sessionId,
  });
  console.log("\n[GET_TOOL_SCHEMAS] resposta sanitizada:");
  console.log(JSON.stringify(safeSchemaSummary(schemaResult), null, 2));

  const result = object(schemaResult);
  if (result.resultType && result.resultType !== "completed") {
    throw new Error(`COMPOSIO_GET_TOOL_SCHEMAS terminou com resultType=${String(result.resultType)}.`);
  }
  console.log("\nDiagnóstico concluído. Nenhuma ferramenta de publicação foi executada.");
}

try {
  await main();
} catch (error) {
  console.error("\n[ERRO]", error instanceof Error ? error.stack ?? error.message : "Falha inesperada.");
  process.exitCode = 1;
} finally {
  try {
    await persistLog();
    originalConsoleLog(`Diagnóstico guardado em: ${logPath}`);
    originalConsoleLog("Envia esse ficheiro .log para análise. O terminal mostra apenas esta indicação.");
  } catch (error) {
    originalConsoleError("Não foi possível gravar o ficheiro de log:", error);
    process.exitCode = 1;
  }
}
