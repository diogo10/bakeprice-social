import { Composio } from "@composio/core";

let client: Composio | undefined;

function getClient(): Composio {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) throw new Error("COMPOSIO_API_KEY is not configured.");
  client ??= new Composio({ apiKey, allowTracking: false });
  return client;
}

/**
 * Returns Instagram tools exposed to the configured Composio user.
 * The COMPOSIO_USER_ID must match the entity/user ID that owns the existing
 * Instagram connected account in Composio. Do not guess this value.
 */
export async function listInstagramTools() {
  const userId = process.env.COMPOSIO_USER_ID;
  if (!userId) throw new Error("COMPOSIO_USER_ID is not configured.");

  const session = await getClient().create(userId, {
    toolkits: { enabled: ["instagram"] },
    manageConnections: { enabled: false },
  });

  const tools = await session.tools();
  return tools;
}

/**
 * Deliberately not wired to a public route yet.
 * Before enabling publishing, inspect the live tool schemas from this
 * connected account and verify the image URL, caption, container ID and
 * account selection fields. Publishing must remain approval-gated.
 */
export async function executeInstagramTool(
  toolSlug: string,
  arguments_: Record<string, unknown>,
) {
  const userId = process.env.COMPOSIO_USER_ID;
  if (!userId) throw new Error("COMPOSIO_USER_ID is not configured.");

  const allowedTools = new Set([
    "INSTAGRAM_POST_IG_USER_MEDIA",
    "INSTAGRAM_PUBLISH_IG_USER_MEDIA",
    "INSTAGRAM_CREATE_CAROUSEL_CONTAINER",
  ]);
  if (!allowedTools.has(toolSlug)) {
    throw new Error("This Instagram tool is not allow-listed.");
  }

  const session = await getClient().create(userId, {
    toolkits: { enabled: ["instagram"] },
    manageConnections: { enabled: false },
  });

  return session.execute(toolSlug, arguments_);
}
