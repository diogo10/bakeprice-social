export type InstagramMediaRecord = Record<string, unknown>;

function asRecord(value: unknown): InstagramMediaRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as InstagramMediaRecord
    : {};
}

function numericValue(record: InstagramMediaRecord, keys: string[]): number | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
    if (typeof value === "string" && value.trim() !== "") {
      const parsed = Number(value);
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    }
  }
  return undefined;
}

function textValue(record: InstagramMediaRecord, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

export function buildInstagramAnalytics(profileValue: unknown, mediaValue: unknown) {
  const profile = asRecord(profileValue);
  const media = Array.isArray(mediaValue) ? mediaValue.map(asRecord) : [];
  const followers = numericValue(profile, ["followers_count", "followers"]);
  const rows = media.map((item) => {
    const likes = numericValue(item, ["like_count", "likes"]);
    const comments = numericValue(item, ["comments_count", "comments"]);
    const interactions = (likes ?? 0) + (comments ?? 0);
    return {
      id: textValue(item, ["id", "media_id"]) ?? null,
      caption: textValue(item, ["caption", "text"]) ?? "",
      permalink: textValue(item, ["permalink", "url"]) ?? null,
      timestamp: textValue(item, ["timestamp", "created_time", "date"]) ?? null,
      mediaType: textValue(item, ["media_type", "media_product_type"]) ?? "UNKNOWN",
      likes: likes ?? null,
      comments: comments ?? null,
      interactions: likes === undefined && comments === undefined ? null : interactions,
      hasMetrics: likes !== undefined || comments !== undefined,
    };
  });

  const measured = rows.filter((item) => item.hasMetrics);
  const totalLikes = rows.reduce((sum, item) => sum + (item.likes ?? 0), 0);
  const totalComments = rows.reduce((sum, item) => sum + (item.comments ?? 0), 0);
  const totalInteractions = totalLikes + totalComments;
  const typeCounts = rows.reduce<Record<string, number>>((counts, item) => {
    counts[item.mediaType] = (counts[item.mediaType] ?? 0) + 1;
    return counts;
  }, {});
  const topPosts = [...rows]
    .filter((item) => item.interactions !== null)
    .sort((a, b) => (b.interactions ?? 0) - (a.interactions ?? 0))
    .slice(0, 5)
    .map(({ hasMetrics: _hasMetrics, ...item }) => item);

  return {
    readOnly: true as const,
    source: "recent_media" as const,
    postCount: rows.length,
    measuredPostCount: measured.length,
    metricsCoveragePercent: rows.length ? (measured.length / rows.length) * 100 : null,
    followers: followers ?? null,
    totals: {
      likes: totalLikes,
      comments: totalComments,
      interactions: totalInteractions,
    },
    averages: {
      likesPerMeasuredPost: measured.length ? totalLikes / measured.length : null,
      commentsPerMeasuredPost: measured.length ? totalComments / measured.length : null,
      interactionsPerMeasuredPost: measured.length ? totalInteractions / measured.length : null,
    },
    engagementRatePerPost: followers && measured.length
      ? (totalInteractions / measured.length / followers) * 100
      : null,
    mediaTypeCounts: typeCounts,
    topPosts,
    limitations: [
      "Metrics are calculated from the recent media returned by Instagram, not the account's full history.",
      "Engagement rate is an estimate: average likes plus comments per measured post divided by current followers.",
      "Unavailable like/comment counts are excluded from averages rather than treated as measured zero.",
    ],
  };
}
