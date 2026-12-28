import "dotenv/config";
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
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
const PROFILE_SLUG = "INSTAGRAM_GET_USER_INFO";
const CREATE_SLUG = "INSTAGRAM_POST_IG_USER_MEDIA";
const PUBLISH_SLUG = "INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH";

const logFilePath = resolve(process.env.BAKEPRICE_INSTAGRAM_LOG_PATH || "logs/instagram-publish.jsonl");

function log(stage: string, message: string, details?: Record<string, unknown>, level: "info" | "error" = "info") {
  const timestamp = new Date().toISOString();
  const suffix = details ? " " + JSON.stringify(details) : "";
  console.log(`[BakePrice Instagram][${stage}] ${message}${suffix}`);
  try {
    mkdirSync(dirname(logFilePath), { recursive: true });
    appendFileSync(logFilePath, JSON.stringify({
      timestamp,
      level,
      stage,
      message,
      ...(details ? { details } : {}),
    }) + "\\n", "utf8");
  } catch (writeError) {
    console.error("[BakePrice Instagram][logs] Não foi possível escrever o ficheiro de log:", writeError);
  }
}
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

type ToolSchema = {
  toolSlug?: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  hasFullSchema?: boolean;
  schemaRef?: { tool: string; args: Record<string, unknown> };
};

function unwrapData(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  if (record.data && typeof record.data === "object" && !Array.isArray(record.data)) {
    return record.data as Record<string, unknown>;
  }
  return record;
}

function getSchemas(result: unknown): Map<string, ToolSchema> {
  const map = new Map<string, ToolSchema>();
  const root = result && typeof result === "object" ? result as Record<string, unknown> : {};
  const data = unwrapData(result);
  const raw = (data.toolSchemas ?? data.tool_schemas ?? root.toolSchemas ?? root.tool_schemas) as
    | Record<string, Record<string, unknown>>
    | undefined;
  if (!raw || typeof raw !== "object") return map;
  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== "object") continue;
    const ref = (value.schemaRef ?? value.schema_ref) as Record<string, unknown> | undefined;
    const refArgs = (ref?.args ?? {}) as Record<string, unknown>;
    const inputSchema = value.inputSchema ?? value.input_schema;
    const slug = String(value.toolSlug ?? value.tool_slug ?? key);
    map.set(slug, {
      toolSlug: slug,
      description: typeof value.description === "string" ? value.description : undefined,
      hasFullSchema: value.hasFullSchema === true || value.has_full_schema === true,
      inputSchema: inputSchema && typeof inputSchema === "object"
        ? inputSchema as Record<string, unknown>
        : undefined,
      schemaRef: typeof ref?.tool === "string"
        ? { tool: String(ref.tool), args: refArgs }
        : undefined,
    });
  }
  return map;
}

function mergeSchemas(target: Map<string, ToolSchema>, source: Map<string, ToolSchema>) {
  for (const [slug, schema] of source) target.set(slug, schema);
}

async function discoverSchemas(session: {
  search: (params: { query: string; toolkits?: string[] }) => Promise<unknown>;
}): Promise<Map<string, ToolSchema>> {
  // Search results already contain full schemas for the three exact tools.
  // Do not resolve every related schemaRef: those unrelated tools are not
  // needed for this single-image publishing flow and can fail independently.
  const targets = [
    { slug: PROFILE_SLUG, query: "Instagram Get User Info authenticated professional account profile username" },
    { slug: CREATE_SLUG, query: "Instagram Post IG User Media create single image media container image_url caption" },
    { slug: PUBLISH_SLUG, query: "Instagram Publish IG User Media publish existing media container creation_id" },
  ];
  const schemas = new Map<string, ToolSchema>();

  for (const target of targets) {
    log("schema.search", "A procurar schema da ferramenta necessária", { expectedSlug: target.slug });
    const result = await session.search({ query: target.query, toolkits: ["instagram"] });
    const found = getSchemas(result);
    const exact = found.get(target.slug);
    log("schema.search", "Pesquisa concluída", {
      expectedSlug: target.slug,
      returnedSlugs: [...found.keys()],
      exactFound: Boolean(exact),
      hasInputSchema: Boolean(exact?.inputSchema),
      hasFullSchema: exact?.hasFullSchema ?? null,
    });

    if (!exact?.inputSchema || exact.hasFullSchema === false) {
      throw new Error(
        `Composio não devolveu o input schema completo para ${target.slug}. Ferramentas relacionadas não serão resolvidas automaticamente.`,
      );
    }
    schemas.set(target.slug, exact);
  }

  log("schema.summary", "Os três schemas necessários estão completos", {
    slugs: [...schemas.keys()],
  });
  return schemas;
}

function extractObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function responseData(value: unknown): Record<string, unknown> {
  const root = extractObject(value);
  return extractObject(root.data);
}

function assertExecutionCompleted(value: unknown, stage: string) {
  const record = extractObject(value);
  const resultType = record.resultType ?? record.result_type;
  const error = record.error;
  if (resultType && resultType !== "completed") {
    throw new Error(`Composio ${stage} terminou com resultType=${String(resultType)}: ${typeof error === "string" ? error : "sem detalhe de erro"}`);
  }
  if (error && typeof error === "string") {
    throw new Error(`Composio ${stage} devolveu erro: ${error}`);
  }
}

function explicitId(value: unknown, keys: string[]): string | undefined {
  const root = extractObject(value);
  const data = responseData(value);
  for (const source of [data, root]) {
    for (const key of keys) {
      const candidate = source[key];
      if (typeof candidate === "string" || typeof candidate === "number") {
        return String(candidate);
      }
    }
  }
  return undefined;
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
  log("run.start", "Execução do comando post:instagram iniciada", { campaignId });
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
  log("account", "Conta conectada validada", {
    accountStatus: account.status,
    toolkit: toolkit?.slug ?? null,
    connectedAccountIdSuffix: connectedAccountId.slice(-6),
  });
  log("session", "Sessão Composio criada", { sessionId: session.sessionId, toolkit: "instagram" });
  const schemas = await discoverSchemas(session);
  const profileSchema = schemas.get(PROFILE_SLUG);
  const createSchema = schemas.get(CREATE_SLUG);
  const publishSchema = schemas.get(PUBLISH_SLUG);
  if (!profileSchema || !createSchema || !publishSchema ||
      !profileSchema.inputSchema || !createSchema.inputSchema || !publishSchema.inputSchema) {
    throw new Error("Não foi possível obter os três schemas completos. Nada foi publicado.");
  }

  log("start", "Início do fluxo de publicação", { campaignId, imageHost: new URL(imageUrl).host });
  console.log("\nBakePrice — publicação Instagram");
  console.log("A confirmar conta, imagem, legenda e schemas atuais…");
  const profileArgs = buildArguments(profileSchema, {});
  log("profile", "A consultar perfil autenticado", { toolSlug: PROFILE_SLUG, argumentKeys: Object.keys(profileArgs) });
  const profile = await session.execute(PROFILE_SLUG, profileArgs);
  assertExecutionCompleted(profile, "consulta de perfil");
  const profileRecord = profile as Record<string, unknown>;
  const profileData = responseData(profile);
  const username = String(profileData.username ?? profileRecord.username ?? "").replace(/^@/, "").toLowerCase();
  const igUserId = explicitId(profile, ["ig_user_id", "user_id", "id"]);
  log("profile", "Resposta do perfil recebida", {
    resultType: profileRecord.resultType ?? null,
    dataKeys: Object.keys(profileData),
    username: username || null,
    hasInstagramUserId: Boolean(igUserId),
  });
  if (username !== expectedUsername) throw new Error(`Conta autenticada inesperada: @${username || "desconhecida"}. Esperado @${expectedUsername}. Nada foi publicado.`);
  if (!igUserId) throw new Error("Não foi possível identificar o ID da conta Instagram. Nada foi publicado.");

  const imageField = pickProperty(createSchema, ["image_url", "imageUrl"]);
  const captionField = pickProperty(createSchema, ["caption"]);
  const userField = pickProperty(createSchema, ["ig_user_id", "user_id"]);
  if (!imageField || !captionField) throw new Error("O schema de criação não contém image_url e caption reconhecidos. Nada foi publicado.");
  const createValues: Record<string, unknown> = { [imageField]: imageUrl, [captionField]: caption };
  // Instagram image containers use image_url and omit media_type.
  // The live schema only permits REELS, CAROUSEL, or STORIES for media_type.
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
    log("run.cancelled", "Execução cancelada pelo utilizador; nenhuma publicação foi criada.");
    console.log("Cancelado. Nenhuma publicação foi criada.");
    return;
  }

  log("publish.create", "A criar content container", { toolSlug: CREATE_SLUG, argumentKeys: Object.keys(createArgs) });
  const container = await session.execute(CREATE_SLUG, createArgs) as unknown;
  assertExecutionCompleted(container, "criação do content container");
  log("publish.create", "Resposta do content container", {
    resultType: (container as Record<string, unknown> | null)?.resultType ?? null,
    dataKeys: Object.keys(responseData(container)),
    hasCreationId: Boolean(explicitId(container, ["id", "creation_id", "creationId", "container_id"])),
  });
  const creationId = explicitId(container, ["id", "creation_id", "creationId", "container_id"]);
  if (!creationId) throw new Error("O Instagram não devolveu um ID de content container. Não foi feita a chamada de publicação.");
  const publishArgs = { ...publishArgsTemplate, [publishIdField]: creationId };
  log("publish.final", "A publicar content container", { toolSlug: PUBLISH_SLUG, argumentKeys: Object.keys(publishArgs) });
  const published = await session.execute(PUBLISH_SLUG, publishArgs) as unknown;
  assertExecutionCompleted(published, "publicação final");
  log("publish.final", "Resposta da publicação", {
    resultType: (published as Record<string, unknown> | null)?.resultType ?? null,
    dataKeys: Object.keys(responseData(published)),
    hasMediaId: Boolean(explicitId(published, ["id", "media_id", "mediaId"])),
    hasPermalink: Boolean(responseData(published).permalink),
  });
  const publishedRecord = published as Record<string, unknown>;
  const mediaId = explicitId(published, ["id", "media_id", "mediaId"]);
  editorialStore.markCampaignPublished(campaignId, mediaId ?? null, typeof responseData(published).permalink === "string" ? String(responseData(published).permalink) : typeof publishedRecord.permalink === "string" ? publishedRecord.permalink : null);
  editorialStore.close();
  console.log("\nPublicação concluída.");
  console.log("ID: " + (mediaId ?? "não devolvido"));
  if (publishedRecord.permalink) console.log("URL: " + String(publishedRecord.permalink));
  log("run.success", "Publicação concluída e registada em SQLite", {
    campaignId,
    mediaId: mediaId ?? null,
    permalink: typeof responseData(published).permalink === "string" ? responseData(published).permalink : publishedRecord.permalink ?? null,
  });
}
main().catch((error) => {
  log("run.error", error instanceof Error ? error.message : "Falha inesperada.", {
    name: error instanceof Error ? error.name : null,
  }, "error");
  editorialStore.close();
  console.error("\n[ERRO] " + (error instanceof Error ? error.message : "Falha inesperada."));
  if (error && typeof error === "object") {
    const err = error as Record<string, unknown>;
    console.error("[DIAGNÓSTICO]", JSON.stringify({
      name: err.name ?? null,
      code: err.code ?? null,
      statusCode: err.statusCode ?? null,
      requestId: err.requestId ?? null,
      cause: err.cause instanceof Error ? err.cause.message : undefined,
    }));
  }
  process.exitCode = 1;
});
