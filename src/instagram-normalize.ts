const MEDIA_COLLECTION_KEYS = [
  "data", "items", "media", "results", "posts", "instagram_media",
  "ig_user_media", "recent_media", "response", "result", "output",
] as const;

const MEDIA_ITEM_KEYS = new Set([
  "id", "media_id", "media_type", "media_url", "permalink", "caption",
  "timestamp", "like_count", "comments_count",
]);

function looksLikeMediaItems(value: unknown[]): boolean {
  return value.length === 0 || value.some((item) =>
    item !== null && typeof item === "object" && !Array.isArray(item) &&
    Object.keys(item as Record<string, unknown>).some((key) => MEDIA_ITEM_KEYS.has(key))
  );
}

/**
 * Composio tool results can wrap the provider payload in one or more
 * response/result/output objects. Return only a recognized media collection.
 */
export function extractInstagramMediaItems(value: unknown, depth = 0): unknown[] | undefined {
  if (depth > 8 || value === null || value === undefined) return undefined;
  if (Array.isArray(value)) {
    if (looksLikeMediaItems(value)) return value;
    for (const item of value) {
      const nested = extractInstagramMediaItems(item, depth + 1);
      if (nested) return nested;
    }
    return undefined;
  }
  if (typeof value !== "object") return undefined;

  const record = value as Record<string, unknown>;
  for (const key of MEDIA_COLLECTION_KEYS) {
    if (!(key in record)) continue;
    const candidate = record[key];
    if (Array.isArray(candidate) && looksLikeMediaItems(candidate)) return candidate;
    const nested = extractInstagramMediaItems(candidate, depth + 1);
    if (nested) return nested;
  }
  return undefined;
}
