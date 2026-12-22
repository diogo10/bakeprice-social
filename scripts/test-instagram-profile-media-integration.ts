import "dotenv/config";

const baseUrl = (process.env.BAKEPRICE_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const password = process.env.DASHBOARD_PASSWORD?.trim();

type ToolSchema = {
  toolSlug?: string;
  inputSchema?: { required?: unknown; properties?: unknown };
};

function fail(message: string): never {
  console.error(`[FAIL] ${message}`);
  process.exit(1);
}

function parseArguments(name: string): Record<string, unknown> {
  const raw = process.env[name];
  if (!raw) return {};
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    fail(`${name} must contain valid JSON.`);
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(`${name} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

function requiredFields(schema: ToolSchema | undefined): string[] {
  const required = schema?.inputSchema?.required;
  return Array.isArray(required) ? required.filter((item): item is string => typeof item === "string") : [];
}

function assertRequired(slug: string, schema: ToolSchema | undefined, args: Record<string, unknown>, envName: string) {
  const missing = requiredFields(schema).filter((field) => !(field in args));
  if (missing.length) {
    fail(`${slug} requires argument(s): ${missing.join(", ")}. Set ${envName} to a JSON object matching the live schema.`);
  }
}

async function request(path: string, init: RequestInit = {}): Promise<{ response: Response; body: any }> {
  let response: Response;
  try {
    const headers = new Headers(init.headers);
    headers.set("x-dashboard-password", password!);
    if (init.body && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    fail(`Could not reach ${baseUrl}: ${error instanceof Error ? error.message : "network error"}`);
  }
  let body: any;
  try {
    body = await response.json();
  } catch {
    fail(`${path} did not return valid JSON (HTTP ${response.status}).`);
  }
  return { response, body };
}

async function main() {
  console.log("\\nBakePrice Social — live Instagram profile/media integration test");
  console.log("Uses authenticated read-only endpoints. No publishing, editing, or deletion.\\n");
  if (!password) fail("DASHBOARD_PASSWORD is missing from .env.");

  const { response: schemaResponse, body: schemaBody } = await request("/api/instagram/read-tools/schemas");
  if (schemaResponse.status === 401) fail("Dashboard authentication failed. Check DASHBOARD_PASSWORD.");
  if (!schemaResponse.ok || schemaBody.ok !== true || schemaBody.readOnly !== true) {
    fail(`Schema endpoint failed (HTTP ${schemaResponse.status}).`);
  }
  console.log("[PASS] Authenticated read-only schemas retrieved.");

  const schemas = Array.isArray(schemaBody.schemas) ? schemaBody.schemas as ToolSchema[] : [];
  const profileSchema = schemas.find((item) => item.toolSlug === "INSTAGRAM_GET_USER_INFO");
  const mediaSchema = schemas.find((item) => item.toolSlug === "INSTAGRAM_GET_IG_USER_MEDIA");
  if (!profileSchema?.inputSchema || !mediaSchema?.inputSchema) {
    fail("The profile or media input schema is missing from Composio.");
  }

  const profileArgs = parseArguments("INSTAGRAM_PROFILE_ARGUMENTS_JSON");
  const mediaArgs = parseArguments("INSTAGRAM_MEDIA_ARGUMENTS_JSON");
  assertRequired("INSTAGRAM_GET_USER_INFO", profileSchema, profileArgs, "INSTAGRAM_PROFILE_ARGUMENTS_JSON");

  const { response: profileResponse, body: profileBody } = await request("/api/instagram/profile/read", {
    method: "POST",
    body: JSON.stringify({ arguments: profileArgs }),
  });
  if (!profileResponse.ok || profileBody.ok !== true || profileBody.readOnly !== true) {
    fail(`Profile read failed (HTTP ${profileResponse.status}): ${String(profileBody.error ?? "unexpected response").slice(0, 300)}`);
  }
  if (!profileBody.profile || typeof profileBody.profile !== "object") {
    fail("Profile read returned no profile object.");
  }
  console.log("[PASS] Live Instagram profile read succeeded (response values omitted).");

  // The media tool requires the Instagram user ID. Prefer the ID returned by
  // the profile read; allow an explicit .env override for unusual response shapes.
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
      if ((key === "ig_user_id" || key === "user_id" || key === "id") && (typeof candidate === "string" || typeof candidate === "number")) {
        return String(candidate);
      }
    }
    for (const nested of Object.values(record)) {
      const found = findInstagramUserId(nested, depth + 1);
      if (found) return found;
    }
    return undefined;
  }

  const mediaRequired = requiredFields(mediaSchema);
  const discoveredUserId = findInstagramUserId(profileBody.profile);
  if (mediaRequired.includes("ig_user_id") && !("ig_user_id" in mediaArgs)) {
    if (!discoveredUserId) {
      fail(`The profile was read, but its response did not expose an Instagram user ID. Set INSTAGRAM_MEDIA_ARGUMENTS_JSON={"ig_user_id":"YOUR_INSTAGRAM_USER_ID"} in .env.`);
    }
    mediaArgs.ig_user_id = discoveredUserId;
  }
  assertRequired("INSTAGRAM_GET_IG_USER_MEDIA", mediaSchema, mediaArgs, "INSTAGRAM_MEDIA_ARGUMENTS_JSON");

  const { response: mediaResponse, body: mediaBody } = await request("/api/instagram/media/read", {
    method: "POST",
    body: JSON.stringify({ arguments: mediaArgs }),
  });
  if (!mediaResponse.ok || mediaBody.ok !== true || mediaBody.readOnly !== true) {
    fail(`Recent media read failed (HTTP ${mediaResponse.status}): ${String(mediaBody.error ?? "unexpected response").slice(0, 300)}`);
  }
  if (!mediaBody.media || typeof mediaBody.media !== "object") {
    fail("Recent media read returned no media response object.");
  }
  console.log("[PASS] Live Instagram recent-media read succeeded (response values omitted).");
  console.log("\\nResult: schema discovery, profile read, and recent-media read all passed.");
  console.log("Safety: only the two allow-listed read tools were called; no content was created, edited, deleted, or published.");
}

await main();
