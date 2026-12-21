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

/**
 * Searches the connected Instagram toolkit for the publishing tools and
 * returns their current schemas. The user ID must match the identity that
 * owns the existing Instagram connected account in Composio.
 */
export async function listInstagramTools() {
  const session = await getClient().sessions.create(getUserId(), {
    toolkits: { enable: ["instagram"] },
    manageConnections: false,
    sandbox: { enable: false },
  });

  return session.search({
    query: "Find the current Instagram tools and input schemas for creating an image post container, publishing a media container, and creating carousel containers. Exclude deprecated actions.",
    toolkits: ["instagram"],
  });
}

/**
 * Deliberately not wired to a public route yet.
 * Publishing stays disabled until the current tool schemas and the Composio
 * account/user mapping have been verified.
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

  const session = await getClient().sessions.create(getUserId(), {
    toolkits: { enable: ["instagram"] },
    manageConnections: false,
    sandbox: { enable: false },
    tools: {
      instagram: { enable: [...allowedTools] },
    },
  });

  return session.execute(toolSlug, arguments_);
}
