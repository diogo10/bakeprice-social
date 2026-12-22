import "dotenv/config";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { Composio } from "@composio/core";

const required = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is missing from .env.`);
  return value;
};

const apiKey = required("COMPOSIO_API_KEY");
const userId = required("COMPOSIO_USER_ID");
const connectedAccountId = required("COMPOSIO_CONNECTED_ACCOUNT_ID");
const expectedUsername = (process.env.BAKEPRICE_INSTAGRAM_USERNAME || "bakepriceofficial").replace(/^@/, "").toLowerCase();
const imageUrl = required("BAKEPRICE_INSTAGRAM_IMAGE_URL");
const caption = [
  "O BakePrice está de volta. E os teus lucros também. 💗",
  "",
  "Saber quanto custa produzir é o primeiro passo para definir preços com confiança.",
  "Com o BakePrice, cria fichas técnicas, calcula custos e margens e acompanha a rentabilidade de cada produto.",
  "",
  "Menos contas à mão. Mais clareza para fazer crescer o teu negócio.",
  "",
  "Conhece o BakePrice em bakeprice.com",
  "",
  "#BakePrice #Pastelaria #Confeitaria #GestãoDeCustos #Precificação #Empreendedorismo #NegócioDePastelaria",
].join("\n");

function assertHttpsUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:") throw new Error("A imagem tem de estar alojada num URL HTTPS público.");
  return url.toString();
}

function findId(value: unknown, depth = 0): string | undefined {
  if (depth > 8 || !value || typeof value !== "object") return undefined;
  if (Array.isArray(value)) {
    for (const item of value) { const found = findId(item, depth + 1); if (found) return found; }
    return undefined;
  }
  const record = value as Record<string, unknown>;
  for (const key of ["ig_user_id", "user_id", "id"]) {
    const candidate = record[key];
    if (typeof candidate === "string" || typeof candidate === "number") return String(candidate);
  }
  for (const nested of Object.values(record)) { const found = findId(nested, depth + 1); if (found) return found; }
  return undefined;
}

type ToolSchema = { toolSlug?: string; description?: string; inputSchema?: Record<string, unknown>; hasFullSchema?: boolean };
function getSchemas(result: unknown): Map<string, ToolSchema> {
  const raw = (result as { toolSchemas?: Record<string, ToolSchema> }).toolSchemas ?? {};
  const map = new Map<string, ToolSchema>();
  for (const item of Object.values(raw)) if (item.toolSlug) map.set(item.toolSlug, item);
  return map;
}
function properties(schema: ToolSchema): Record<string, { type?: string; enum?: unknown[] }> {
  const input = schema.inputSchema as { properties?: Record<string, { type?: string; enum?: unknown[] }> } | undefined;
  return input?.properties ?? {};
}
function requiredKeys(schema: ToolSchema): string[] {
  const input = schema.inputSchema as { required?: string[] } | undefined;
  return input?.required ?? [];
}
function buildArguments(schema: ToolSchema, values: Record<string, unknown>): Record<string, unknown> {
  const props = properties(schema);
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    const match = Object.keys(props).find((candidate) => candidate.toLowerCase() === key.toLowerCase());
    if (match) result[match] = value;
  }
  const missing = requiredKeys(schema).filter((key) => !(key in result));
  if (missing.length) throw new Error(`Schema ${schema.toolSlug} requires unsupported field(s): ${missing.join(", ")}. No Instagram write action was executed.`);
  return result;
}
function pickProperty(schema: ToolSchema, candidates: string[]): string | undefined {
  const names = Object.keys(properties(schema));
  return names.find((name) => candidates.includes(name.toLowerCase()));
}
async function main() {
  assertHttpsUrl(imageUrl);
  const composio = new Composio({ apiKey, allowTracking: false });
  const account = await composio.connectedAccounts.get(connectedAccountId) as unknown as Record<string, unknown>;
  const toolkit = account.toolkit as Record<string, unknown> | undefined;
  if (String(account.status).toUpperCase() !== "ACTIVE" || String(toolkit?.slug).toLowerCase() !== "instagram") {
    throw new Error("A conta Composio configurada não está ativa ou não pertence ao Instagram.");
  }

  const session = await composio.sessions.create(userId, {
    toolkits: ["instagram"],
    manageConnections: false,
    sandbox: { enable: false },
    connectedAccounts: { instagram: [connectedAccountId] },
  });
  const search = await session.search({
    query: "Return full input schemas for INSTAGRAM_GET_USER_INFO, INSTAGRAM_POST_IG_USER_MEDIA and INSTAGRAM_PUBLISH_IG_USER_MEDIA. These are for verifying the authenticated account, creating one image media container, and publishing that container. Do not execute any tools.",
    toolkits: ["instagram"],
  });
  const schemas = getSchemas(search);
  const profileSchema = schemas.get("INSTAGRAM_GET_USER_INFO");
  const createSchema = schemas.get("INSTAGRAM_POST_IG_USER_MEDIA");
  const publishSchema = schemas.get("INSTAGRAM_PUBLISH_IG_USER_MEDIA");
  if (!profileSchema || !createSchema || !publishSchema ||
      !profileSchema.inputSchema || !createSchema.inputSchema || !publishSchema.inputSchema) {
    throw new Error("Não foi possível obter os três schemas completos. Nada foi publicado.");
  }

  console.log("\nBakePrice — publicação Instagram");
  console.log("A confirmar conta, imagem, legenda e schemas atuais…");
  const profile = await session.execute("INSTAGRAM_GET_USER_INFO", {});
  const profileRecord = profile as Record<string, unknown>;
  const username = String(profileRecord.username ?? (profileRecord.data as Record<string, unknown> | undefined)?.username ?? "").replace(/^@/, "").toLowerCase();
  const igUserId = findId(profile);
  if (username !== expectedUsername) throw new Error(`Conta autenticada inesperada: @${username || "desconhecida"}. Esperado @${expectedUsername}. Nada foi publicado.`);
  if (!igUserId) throw new Error("Não foi possível identificar o ID da conta Instagram. Nada foi publicado.");

  const imageField = pickProperty(createSchema, ["image_url", "imageUrl"]);
  const captionField = pickProperty(createSchema, ["caption"]);
  const userField = pickProperty(createSchema, ["ig_user_id", "user_id"]);
  if (!imageField || !captionField) throw new Error("O schema de criação não contém image_url e caption reconhecidos. Nada foi publicado.");
  const createValues: Record<string, unknown> = { [imageField]: imageUrl, [captionField]: caption };
  const mediaTypeField = pickProperty(createSchema, ["media_type", "mediaType"]);
  if (mediaTypeField) createValues[mediaTypeField] = "IMAGE";
  if (userField) createValues[userField] = igUserId;
  const createArgs = buildArguments(createSchema, createValues);

  const publishIdField = pickProperty(publishSchema, ["creation_id", "creationId", "container_id"]);
  if (!publishIdField) throw new Error("O schema de publicação não contém creation_id/container_id reconhecido. Nada foi publicado.");
  const publishValues: Record<string, unknown> = { [publishIdField]: "__CREATION_ID__" };
  const publishUserField = pickProperty(publishSchema, ["ig_user_id", "user_id"]);
  if (publishUserField) publishValues[publishUserField] = igUserId;
  const publishArgsTemplate = buildArguments(publishSchema, publishValues);

  const fingerprint = createHash("sha256").update(imageUrl + "\n" + caption).digest("hex");
  const statePath = "data/instagram-published.json";
  if (existsSync(statePath)) {
    const state = JSON.parse(readFileSync(statePath, "utf8")) as { fingerprints?: string[] };
    if (state.fingerprints?.includes(fingerprint)) throw new Error("Este conteúdo já foi publicado por este comando. Bloqueio de duplicado ativo.");
  }

  console.log("\nConta confirmada: @" + username);
  console.log("Imagem: " + imageUrl);
  console.log("\nLegenda:");
  console.log(caption);
  console.log("\nSerá criado um único post de imagem. Para avançar, escreve exatamente PUBLICAR.");
  const rl = createInterface({ input, output });
  const confirmation = (await rl.question("> ")).trim();
  rl.close();
  if (confirmation !== "PUBLICAR") {
    console.log("Cancelado. Nenhuma publicação foi criada.");
    return;
  }

  const container = await session.execute("INSTAGRAM_POST_IG_USER_MEDIA", createArgs) as unknown;
  const creationId = findId(container);
  if (!creationId) throw new Error("O Instagram não devolveu um ID de content container. Não foi feita a chamada de publicação.");
  const publishArgs = { ...publishArgsTemplate, [publishIdField]: creationId };
  const published = await session.execute("INSTAGRAM_PUBLISH_IG_USER_MEDIA", publishArgs) as unknown;
  const publishedRecord = published as Record<string, unknown>;
  const mediaId = findId(published);
  mkdirSync("data", { recursive: true });
  const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) as { fingerprints?: string[]; posts?: unknown[] } : {};
  writeFileSync(statePath, JSON.stringify({
    fingerprints: [...(state.fingerprints ?? []), fingerprint],
    posts: [...(state.posts ?? []), { mediaId: mediaId ?? null, publishedAt: new Date().toISOString(), username, permalink: publishedRecord.permalink ?? null }],
  }, null, 2) + "\n", { mode: 0o600 });
  console.log("\nPublicação concluída.");
  console.log("ID: " + (mediaId ?? "não devolvido"));
  if (publishedRecord.permalink) console.log("URL: " + String(publishedRecord.permalink));
}
main().catch((error) => {
  console.error("\n[ERRO] " + (error instanceof Error ? error.message : "Falha inesperada."));
  process.exitCode = 1;
});
