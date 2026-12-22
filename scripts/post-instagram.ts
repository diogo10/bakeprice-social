import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { Composio } from "@composio/core";
import { createSqliteEditorialStore } from "../src/editorial-store.js";

const required = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is missing from .env.`);
  return value;
};

const apiKey = required("COMPOSIO_API_KEY");
const userId = required("COMPOSIO_USER_ID");
const connectedAccountId = required("COMPOSIO_CONNECTED_ACCOUNT_ID");
const expectedUsername = (process.env.BAKEPRICE_INSTAGRAM_USERNAME || "bakepriceofficial").replace(/^@/, "").toLowerCase();
const campaignId = "bakeprice-comeback-pt-2026-12";
const imagePath = "data/instagram/comeback/bakeprice-comeback-instagram.jpg";
const imageUrl = "https://raw.githubusercontent.com/diogo10/bakeprice-social/main/data/instagram/comeback/bakeprice-comeback-instagram.jpg";
const editorialStore = createSqliteEditorialStore(process.env.BAKEPRICE_DATABASE_PATH ?? "data/bakeprice-editorial.sqlite");
let caption = [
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

type ToolSchema = {
  toolSlug?: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  hasFullSchema?: boolean;
  schemaRef?: { tool: string; args: Record<string, unknown> };
};
function getSchemas(result: unknown): Map<string, ToolSchema> {
  const map = new Map<string, ToolSchema>();
  if (!result || typeof result !== "object") return map;
  const record = result as Record<string, unknown>;
  const data = record.data && typeof record.data === "object"
    ? record.data as Record<string, unknown>
    : record;
  const raw = (data.toolSchemas ?? data.tool_schemas ?? record.toolSchemas ?? record.tool_schemas) as
    | Record<string, Record<string, unknown>>
    | undefined;
  if (raw && typeof raw === "object") {
    for (const [key, value] of Object.entries(raw)) {
      if (!value || typeof value !== "object") continue;
      const toolSlug = String(value.toolSlug ?? value.tool_slug ?? key);
      const inputSchema = value.inputSchema ?? value.input_schema;
      const ref = (value.schemaRef ?? value.schema_ref) as Record<string, unknown> | undefined;
      const refArgs = (ref?.args ?? {}) as Record<string, unknown>;
      map.set(toolSlug, {
        toolSlug,
        description: typeof value.description === "string" ? value.description : undefined,
        hasFullSchema: value.hasFullSchema === true || value.has_full_schema === true,
        inputSchema: inputSchema && typeof inputSchema === "object"
          ? inputSchema as Record<string, unknown>
          : undefined,
        schemaRef: typeof (ref?.tool) === "string"
          ? { tool: String(ref.tool), args: refArgs }
          : undefined,
      });
    }
  }
  return map;
}
async function resolveFullSchemas(session: {
  execute: (toolSlug: string, args: Record<string, unknown>) => Promise<unknown>;
}, searchResult: unknown): Promise<Map<string, ToolSchema>> {
  const schemas = getSchemas(searchResult);
  const pending = [...schemas.values()].filter((schema) =>
    !schema.inputSchema || schema.hasFullSchema === false
  );
  for (const schema of pending) {
    if (!schema.schemaRef) continue;
    const fetched = await session.execute(schema.schemaRef.tool, schema.schemaRef.args);
    for (const [slug, fullSchema] of getSchemas(fetched)) schemas.set(slug, fullSchema);
  }
  return schemas;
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
  const campaign = editorialStore.saveCampaign({
    id: campaignId, market: "PT", channel: "feed", format: "single_image",
    caption, imagePath, imageUrl,
  });
  caption = campaign.caption;
  if (campaign.status === "published") {
    throw new Error("Esta campanha já está marcada como publicada na base de dados SQLite. Não será repetida.");
  }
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
  const schemas = await resolveFullSchemas(session, search);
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
  editorialStore.markCampaignPublished(campaignId, mediaId ?? null, typeof publishedRecord.permalink === "string" ? publishedRecord.permalink : null);
  editorialStore.close();
  console.log("\nPublicação concluída.");
  console.log("ID: " + (mediaId ?? "não devolvido"));
  if (publishedRecord.permalink) console.log("URL: " + String(publishedRecord.permalink));
}
main().catch((error) => {
  editorialStore.close();
  console.error("\n[ERRO] " + (error instanceof Error ? error.message : "Falha inesperada."));
  process.exitCode = 1;
});
