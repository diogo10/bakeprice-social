import { extractInstagramMediaItems } from "./instagram-normalize.js";
import { Composio } from "@composio/core";

let client: Composio | undefined;

function getClient(): Composio {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) throw new Error("COMPOSIO_API_KEY is not configured.");
  client ??= new Composio({ apiKey, allowTracking: false });
  return client;
}

function getUserId(): string {
  const userId = process.env.COMPOSIO_USER_ID;
  if (!userId) throw new Error("COMPOSIO_USER_ID is not configured.");
  return userId;
}

function getSessionConfig() {
  const connectedAccountId = process.env.COMPOSIO_CONNECTED_ACCOUNT_ID;
  const authConfigId = process.env.COMPOSIO_AUTH_CONFIG_ID;

  return {
    toolkits: ["instagram"],
    manageConnections: false,
    sandbox: { enable: false },
    ...(connectedAccountId
      ? { connectedAccounts: { instagram: [connectedAccountId] } }
      : {}),
    ...(authConfigId
      ? { authConfigs: { instagram: authConfigId } }
      : {}),
  };
}

export async function getInstagramConnectionDiagnostics() {
  const connectedAccountId = process.env.COMPOSIO_CONNECTED_ACCOUNT_ID;
  if (!connectedAccountId) {
    throw new Error("COMPOSIO_CONNECTED_ACCOUNT_ID is not configured.");
  }

  const account = (await getClient().connectedAccounts.get(
    connectedAccountId,
  )) as unknown as Record<string, unknown>;

  const toolkit = account.toolkit as Record<string, unknown> | undefined;
  const authConfig = account.authConfig as Record<string, unknown> | undefined;

  // Return only non-secret metadata. Never return OAuth tokens or credentials.
  return {
    connectedAccountId:
      (account.id as string | undefined) ?? connectedAccountId,
    status: account.status ?? null,
    userId: account.userId ?? account.user_id ?? null,
    toolkit: toolkit?.slug ?? null,
    authConfigId: authConfig?.id ?? null,
  };
}

/**
 * Checks the account selected by the application's session.
 * This is read-only and does not create, publish, or modify Instagram media.
 */
export async function getInstagramSessionStatus() {
  const session = await getClient().sessions.create(
    getUserId(),
    getSessionConfig(),
  );

  const result = await session.toolkits();
  const instagram = result.items.find((item) => item.slug === "instagram");

  return {
    sessionId: session.sessionId,
    connected: Boolean(instagram?.connection?.isActive),
    toolkit: instagram
      ? {
          slug: instagram.slug,
          name: instagram.name,
          isActive: instagram.connection?.isActive ?? false,
          accountId:
            instagram.connection?.connectedAccount?.id ?? null,
          accountStatus:
            instagram.connection?.connectedAccount?.status ?? null,
        }
      : null,
  };
}

export async function listInstagramTools() {
  const session = await getClient().sessions.create(
    getUserId(),
    getSessionConfig(),
  );

  const result = await session.search({
    query:
      "Find current read-only Instagram tools for getting the authenticated account profile, listing recent media posts, and retrieving account or media insights. Exclude deprecated actions and do not execute any tools.",
    toolkits: ["instagram"],
  });

  return result;
}

/**
 * Kept server-side and not exposed as a public endpoint.
 * Publishing requires a separate approval-gated route after live schemas
 * have been reviewed and the target account has been verified.
 */
export async function executeInstagramTool(
  toolSlug: string,
  arguments_: Record<string, unknown>,
) {
  const allowedTools = new Set([
    "INSTAGRAM_POST_IG_USER_MEDIA",
    "INSTAGRAM_PUBLISH_IG_USER_MEDIA",
    "INSTAGRAM_CREATE_CAROUSEL_CONTAINER",
  ]);

  if (!allowedTools.has(toolSlug)) {
    throw new Error("This Instagram tool is not allow-listed.");
  }

  const session = await getClient().sessions.create(
    getUserId(),
    getSessionConfig(),
  );

  return session.execute(toolSlug, arguments_);
}


/**
 * Returns the input schemas for the two read-only Instagram tools needed
 * to inspect the authenticated profile and its recent media.
 * This only searches tool metadata; it does not execute Instagram actions.
 */
export async function getInstagramReadToolSchemas() {
  const session = await getClient().sessions.create(
    getUserId(),
    getSessionConfig(),
  );

  const result = await session.search({
    query:
      "Get the authenticated Instagram professional account's own profile information using INSTAGRAM_GET_USER_INFO, and list that account's recent media using INSTAGRAM_GET_IG_USER_MEDIA. Return the exact input schemas for these read-only tools. Do not execute tools.",
    toolkits: ["instagram"],
  });

  const allowed = new Set([
    "INSTAGRAM_GET_USER_INFO",
    "INSTAGRAM_GET_IG_USER_MEDIA",
  ]);
  const schemaMap = (result as unknown as {
    toolSchemas?: Record<
      string,
      {
        toolSlug?: string;
        description?: string;
        inputSchema?: Record<string, unknown>;
        hasFullSchema?: boolean;
      }
    >;
  }).toolSchemas ?? {};

  return Object.values(schemaMap)
    .filter((schema) => schema.toolSlug && allowed.has(schema.toolSlug))
    .map((schema) => ({
      toolSlug: schema.toolSlug,
      description: schema.description ?? null,
      hasFullSchema: schema.hasFullSchema ?? false,
      inputSchema: schema.inputSchema ?? null,
    }));
}


/**
 * Executes only the two explicitly approved read-only Instagram tools.
 * Publishing, messaging, commenting, and mutation tools are never accepted.
 */
export async function executeInstagramReadTool(
  toolSlug: string,
  arguments_: Record<string, unknown> = {},
) {
  const allowedReadTools = new Set([
    "INSTAGRAM_GET_USER_INFO",
    "INSTAGRAM_GET_IG_USER_MEDIA",
  ]);

  if (!allowedReadTools.has(toolSlug)) {
    throw new Error("This Instagram read tool is not allow-listed.");
  }

  const session = await getClient().sessions.create(
    getUserId(),
    getSessionConfig(),
  );

  return session.execute(toolSlug, arguments_);
}

export async function getInstagramProfile(arguments_: Record<string, unknown> = {}) {
  return executeInstagramReadTool("INSTAGRAM_GET_USER_INFO", arguments_);
}

export async function getInstagramRecentMedia(arguments_: Record<string, unknown> = {}) {
  return executeInstagramReadTool("INSTAGRAM_GET_IG_USER_MEDIA", arguments_);
}


function findInstagramUserId(value: unknown, depth = 0): string | undefined {
  if (depth > 8 || value === null || typeof value !== "object") return undefined;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findInstagramUserId(item, depth + 1);
      if (found) return found;
    }
    return undefined;
  }
  const record = value as Record<string, unknown>;
  for (const key of ["ig_user_id", "user_id", "id"]) {
    const candidate = record[key];
    if (typeof candidate === "string" || typeof candidate === "number") {
      return String(candidate);
    }
  }
  for (const nested of Object.values(record)) {
    const found = findInstagramUserId(nested, depth + 1);
    if (found) return found;
  }
  return undefined;
}

/**
 * Fetches a read-only account overview: profile and recent media.
 * The media user ID is derived from the authenticated profile response.
 */
function readJsonArguments(name: string): Record<string, unknown> {
  const raw = process.env[name];
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`${name} must contain a valid JSON object.`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${name} must contain a JSON object.`);
  }
  return parsed as Record<string, unknown>;
}

export async function getInstagramOverview(
  profileArguments: Record<string, unknown> = {},
  mediaArguments: Record<string, unknown> = {},
) {
  // Request the standard Graph API fields that expose public interaction counts.
  // Local JSON overrides allow the live Composio schema to be matched if needed.
  const configuredProfile = readJsonArguments("INSTAGRAM_PROFILE_ARGUMENTS_JSON");
  const configuredMedia = readJsonArguments("INSTAGRAM_MEDIA_ARGUMENTS_JSON");
  const profileRequest = {
    fields: "username,followers_count,media_count",
    ...configuredProfile,
    ...profileArguments,
  };
  const mediaRequest = {
    fields: "id,caption,media_type,permalink,timestamp,like_count,comments_count",
    ...configuredMedia,
    ...mediaArguments,
  };
  const profile = await getInstagramProfile(profileRequest);
  const userId = findInstagramUserId(profile);
  const mediaArgs: Record<string, unknown> = { ...mediaRequest };
  if (!("ig_user_id" in mediaArgs) && userId) {
    mediaArgs.ig_user_id = userId;
  }
  if (!("ig_user_id" in mediaArgs) && !("user_id" in mediaArgs)) {
    throw new Error("Instagram profile response did not include a user ID required to read recent media.");
  }
  const rawMedia = await getInstagramRecentMedia(mediaArgs);
  const mediaItems = extractInstagramMediaItems(rawMedia);
  if (!mediaItems) {
    const topLevelKeys =
      rawMedia && typeof rawMedia === "object" && !Array.isArray(rawMedia)
        ? Object.keys(rawMedia as Record<string, unknown>)
        : [];
    throw new Error(
      `Instagram media response did not contain a recognized collection (top-level keys: ${topLevelKeys.join(", ") || "none"}).`,
    );
  }
  // Normalize Composio's varying response envelopes for the dashboard/API.
  return { profile, media: { data: mediaItems }, readOnly: true };
}
