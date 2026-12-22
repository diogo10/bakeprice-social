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
