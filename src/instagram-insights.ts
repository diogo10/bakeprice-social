import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { buildInstagramAnalytics } from "./instagram-analytics.js";

type Media = Record<string, unknown>;
export type WeeklySnapshot = {
  week: string;
  capturedAt: string;
  postCount: number;
  measuredPostCount: number;
  totals: { likes: number; comments: number; interactions: number };
  averages: { interactionsPerMeasuredPost: number | null };
  mediaTypePerformance: Array<{ mediaType: string; postCount: number; measuredPostCount: number; averageInteractions: number | null }>;
  themePerformance: Array<{ theme: string; postCount: number; measuredPostCount: number; averageInteractions: number | null }>;
};
export interface SnapshotStore {
  save(snapshot: WeeklySnapshot): Promise<{ created: boolean; snapshot: WeeklySnapshot }>;
  list(): Promise<WeeklySnapshot[]>;
}
const themes: Array<[string, string[]]> = [
  ["precificacao", ["preço", "preco", "precificação", "precificacao", "precificar"]],
  ["custos", ["custo", "custos", "ingrediente", "insumo", "ficha técnica", "ficha tecnica"]],
  ["margem-lucro", ["margem", "lucro", "rentabilidade", "markup"]],
  ["producao", ["produção", "producao", "receita", "pastelaria", "confeitaria"]],
];
function record(value: unknown): Media {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Media : {};
}
function metric(item: Media, key: string): number | null {
  const value = item[key];
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value)) && Number(value) >= 0) return Number(value);
  return null;
}
function mediaType(item: Media): string {
  return typeof item.media_type === "string" ? item.media_type : "UNKNOWN";
}
function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
function grouped(items: Media[], keyFn: (item: Media) => string) {
  const groups = new Map<string, { count: number; measured: number; interactions: number }>();
  for (const item of items) {
    const key = keyFn(item);
    const group = groups.get(key) ?? { count: 0, measured: 0, interactions: 0 };
    group.count += 1;
    const likes = metric(item, "like_count"), comments = metric(item, "comments_count");
    if (likes !== null || comments !== null) {
      group.measured += 1;
      group.interactions += (likes ?? 0) + (comments ?? 0);
    }
    groups.set(key, group);
  }
  return [...groups.entries()].map(([name, value]) => ({
    name, postCount: value.count, measuredPostCount: value.measured,
    averageInteractions: value.measured ? value.interactions / value.measured : null,
  })).sort((a, b) => (b.averageInteractions ?? -1) - (a.averageInteractions ?? -1));
}
export function buildInstagramPerformanceComparison(mediaValue: unknown) {
  const items = Array.isArray(mediaValue) ? mediaValue.map(record) : [];
  const analytics = buildInstagramAnalytics({}, items);
  const themeFor = (item: Media) => {
    const caption = typeof item.caption === "string" ? item.caption.toLocaleLowerCase("pt") : "";
    const found = themes.find(([, terms]) => terms.some((term) => caption.includes(term)));
    return found?.[0] ?? "outros";
  };
  return {
    readOnly: true as const,
    sample: { postCount: analytics.postCount, measuredPostCount: analytics.measuredPostCount },
    mediaTypePerformance: grouped(items, mediaType).map(({ name, ...rest }) => ({ mediaType: name, ...rest })),
    themePerformance: grouped(items, themeFor).map(({ name, ...rest }) => ({ theme: name, ...rest })),
    limitations: [
      "Comparação limitada às publicações recentes devolvidas pela API.",
      "Médias excluem publicações sem métricas; amostras pequenas não permitem conclusões robustas.",
      "Temas são classificados por palavras-chave nas legendas e podem não refletir o conteúdo visual.",
    ],
  };
}
export function createWeeklySnapshot(analytics: ReturnType<typeof buildInstagramAnalytics>, comparison: ReturnType<typeof buildInstagramPerformanceComparison>, now = new Date()): WeeklySnapshot {
  return {
    week: isoWeek(now), capturedAt: now.toISOString(),
    postCount: analytics.postCount, measuredPostCount: analytics.measuredPostCount,
    totals: analytics.totals,
    averages: { interactionsPerMeasuredPost: analytics.averages.interactionsPerMeasuredPost },
    mediaTypePerformance: comparison.mediaTypePerformance,
    themePerformance: comparison.themePerformance,
  };
}
export function compareWeeklySnapshots(snapshots: WeeklySnapshot[]) {
  const ordered = [...snapshots].sort((a, b) => a.week.localeCompare(b.week));
  const current = ordered.at(-1) ?? null;
  const previous = ordered.at(-2) ?? null;
  const delta = (a: number, b: number) => ({ absolute: a - b, percent: b === 0 ? null : ((a - b) / b) * 100 });
  return {
    readOnly: true as const, snapshotCount: ordered.length, current, previous,
    changes: current && previous ? {
      interactions: delta(current.totals.interactions, previous.totals.interactions),
      posts: delta(current.postCount, previous.postCount),
      averageInteractions: current.averages.interactionsPerMeasuredPost === null || previous.averages.interactionsPerMeasuredPost === null
        ? null : delta(current.averages.interactionsPerMeasuredPost, previous.averages.interactionsPerMeasuredPost),
    } : null,
  };
}
export function createFileSnapshotStore(filePath = "data/instagram-weekly-snapshots.json"): SnapshotStore {
  async function read(): Promise<WeeklySnapshot[]> {
    try {
      const parsed: unknown = JSON.parse(await readFile(filePath, "utf8"));
      return Array.isArray(parsed) ? parsed as WeeklySnapshot[] : [];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }
  return {
    async list() { return (await read()).sort((a, b) => a.week.localeCompare(b.week)); },
    async save(snapshot) {
      const snapshots = await read();
      const existing = snapshots.find((item) => item.week === snapshot.week);
      if (existing) return { created: false, snapshot: existing };
      snapshots.push(snapshot);
      await mkdir(dirname(filePath), { recursive: true });
      const temporary = `${filePath}.tmp`;
      await writeFile(temporary, JSON.stringify(snapshots, null, 2), "utf8");
      await rename(temporary, filePath);
      return { created: true, snapshot };
    },
  };
}
