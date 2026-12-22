import Database from "better-sqlite3";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";

export type DraftStatus = "draft" | "approved" | "rejected";
export type EditorialDraftRecord = {
  id: string; market: "PT" | "BR"; week: string; date: string;
  channel: "feed" | "stories"; format: string; theme: string; caption: string;
  status: DraftStatus; approved: boolean; publicationEnabled: false;
  createdAt: string; updatedAt: string;
};
export type EditorialEvent = {
  id: number; draftId: string; action: "created" | "edited" | "approved" | "rejected";
  note: string | null; createdAt: string; previousCaption?: string | null;
  newCaption?: string | null;
};
export interface EditorialStore {
  saveDrafts(drafts: Array<Omit<EditorialDraftRecord, "status" | "approved" | "publicationEnabled" | "createdAt" | "updatedAt">>): EditorialDraftRecord[];
  listDrafts(filters?: { market?: "PT" | "BR"; week?: string }): EditorialDraftRecord[];
  getDraft(id: string): EditorialDraftRecord | null;
  editDraft(id: string, caption: string): EditorialDraftRecord | null;
  setDecision(id: string, decision: "approved" | "rejected", note?: string): EditorialDraftRecord | null;
  history(id: string): EditorialEvent[];
  close(): void;
}
type DraftRow = Omit<EditorialDraftRecord, "approved" | "publicationEnabled">;
function mapDraft(row: any): EditorialDraftRecord {
  return { ...row, approved: row.status === "approved", publicationEnabled: false };
}

export function createSqliteEditorialStore(filePath = process.env.BAKEPRICE_DATABASE_PATH ?? "data/bakeprice-editorial.sqlite"): EditorialStore {
  if (filePath !== ":memory:") mkdir(dirname(filePath), { recursive: true }).catch((error) => { throw error; });
  const db = new Database(filePath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS editorial_drafts (
      id TEXT PRIMARY KEY, market TEXT NOT NULL CHECK(market IN ('PT','BR')),
      week TEXT NOT NULL, date TEXT NOT NULL, channel TEXT NOT NULL CHECK(channel IN ('feed','stories')),
      format TEXT NOT NULL, theme TEXT NOT NULL, caption TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','rejected')),
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_editorial_drafts_market_week ON editorial_drafts(market, week);
    CREATE TABLE IF NOT EXISTS editorial_revisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, draft_id TEXT NOT NULL REFERENCES editorial_drafts(id) ON DELETE CASCADE,
      previous_caption TEXT NOT NULL, new_caption TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS editorial_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, draft_id TEXT NOT NULL REFERENCES editorial_drafts(id) ON DELETE CASCADE,
      action TEXT NOT NULL CHECK(action IN ('created','edited','approved','rejected')),
      note TEXT, created_at TEXT NOT NULL
    );
  `);
  const selectDraft = db.prepare("SELECT id, market, week, date, channel, format, theme, caption, status, created_at AS createdAt, updated_at AS updatedAt FROM editorial_drafts WHERE id = ?");
  const event = db.prepare("INSERT INTO editorial_events (draft_id, action, note, created_at) VALUES (?, ?, ?, ?)");
  const now = () => new Date().toISOString();
  return {
    saveDrafts(drafts) {
      const insert = db.prepare(`INSERT OR IGNORE INTO editorial_drafts
        (id,market,week,date,channel,format,theme,caption,status,created_at,updated_at)
        VALUES (@id,@market,@week,@date,@channel,@format,@theme,@caption,'draft',@now,@now)`);
      const transaction = db.transaction((items: typeof drafts) => {
        for (const draft of items) {
          const timestamp = now();
          const result = insert.run({ ...draft, now: timestamp });
          if (result.changes) event.run(draft.id, "created", null, timestamp);
        }
      });
      transaction(drafts);
      return drafts.map((draft) => mapDraft(selectDraft.get(draft.id)));
    },
    listDrafts(filters = {}) {
      let rows: DraftRow[];
      if (filters.market && filters.week) rows = db.prepare("SELECT id,market,week,date,channel,format,theme,caption,status,created_at AS createdAt,updated_at AS updatedAt FROM editorial_drafts WHERE market=? AND week=? ORDER BY date,id").all(filters.market, filters.week) as DraftRow[];
      else if (filters.market) rows = db.prepare("SELECT id,market,week,date,channel,format,theme,caption,status,created_at AS createdAt,updated_at AS updatedAt FROM editorial_drafts WHERE market=? ORDER BY week DESC,date").all(filters.market) as DraftRow[];
      else if (filters.week) rows = db.prepare("SELECT id,market,week,date,channel,format,theme,caption,status,created_at AS createdAt,updated_at AS updatedAt FROM editorial_drafts WHERE week=? ORDER BY date,id").all(filters.week) as DraftRow[];
      else rows = db.prepare("SELECT id,market,week,date,channel,format,theme,caption,status,created_at AS createdAt,updated_at AS updatedAt FROM editorial_drafts ORDER BY week DESC,date").all() as DraftRow[];
      return rows.map(mapDraft);
    },
    getDraft(id) { const row = selectDraft.get(id); return row ? mapDraft(row) : null; },
    editDraft(id, caption) {
      const existing = selectDraft.get(id) as DraftRow | undefined;
      if (!existing || existing.status === "approved") return null;
      const timestamp = now();
      const transaction = db.transaction(() => {
        db.prepare("INSERT INTO editorial_revisions (draft_id,previous_caption,new_caption,created_at) VALUES (?,?,?,?)").run(id, existing.caption, caption, timestamp);
        db.prepare("UPDATE editorial_drafts SET caption=?,status='draft',updated_at=? WHERE id=?").run(caption, timestamp, id);
        event.run(id, "edited", null, timestamp);
      });
      transaction();
      return mapDraft(selectDraft.get(id));
    },
    setDecision(id, decision, note) {
      const existing = selectDraft.get(id) as DraftRow | undefined;
      if (!existing || existing.status === "approved") return null;
      const timestamp = now();
      db.prepare("UPDATE editorial_drafts SET status=?,updated_at=? WHERE id=?").run(decision, timestamp, id);
      event.run(id, decision, note?.slice(0, 500) ?? null, timestamp);
      return mapDraft(selectDraft.get(id));
    },
    history(id) {
      const revisions = db.prepare("SELECT id,draft_id AS draftId,'edited' AS action,NULL AS note,created_at AS createdAt,previous_caption AS previousCaption,new_caption AS newCaption FROM editorial_revisions WHERE draft_id=?").all(id) as EditorialEvent[];
      const events = db.prepare("SELECT id,draft_id AS draftId,action,note,created_at AS createdAt FROM editorial_events WHERE draft_id=?").all(id) as EditorialEvent[];
      return [...events, ...revisions].sort((a,b) => a.createdAt.localeCompare(b.createdAt) || a.id-b.id);
    },
    close() { db.close(); },
  };
}
