import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type DraftStatus = "draft" | "approved" | "rejected";
export type EditorialDraftRecord = {
  id: string; market: "PT" | "BR"; week: string; date: string;
  channel: "feed" | "stories"; format: string; theme: string; caption: string;
  status: DraftStatus; approved: boolean; publicationEnabled: false;
  createdAt: string; updatedAt: string;
};
export type InstagramCampaign = {
  id: string; market: "PT" | "BR"; channel: "feed" | "stories"; format: string;
  caption: string; imagePath: string; imageUrl: string;
  status: "draft" | "published"; mediaId: string | null; permalink: string | null;
  publishedAt: string | null; createdAt: string; updatedAt: string;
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
  saveCampaign(campaign: Pick<InstagramCampaign, "id" | "market" | "channel" | "format" | "caption" | "imagePath" | "imageUrl">): InstagramCampaign;
  getCampaign(id: string): InstagramCampaign | null;
  markCampaignPublished(id: string, mediaId: string | null, permalink: string | null): InstagramCampaign;
  close(): void;
}
type DraftRow = Omit<EditorialDraftRecord, "approved" | "publicationEnabled">;
function mapDraft(row: any): EditorialDraftRecord {
  return { ...row, approved: row.status === "approved", publicationEnabled: false };
}

export function createSqliteEditorialStore(filePath = process.env.BAKEPRICE_DATABASE_PATH ?? "data/bakeprice-editorial.sqlite"): EditorialStore {
  if (filePath !== ":memory:") mkdirSync(dirname(filePath), { recursive: true });
  const db = new DatabaseSync(filePath);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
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
    CREATE TABLE IF NOT EXISTS instagram_campaigns (
      id TEXT PRIMARY KEY, market TEXT NOT NULL CHECK(market IN ('PT','BR')),
      channel TEXT NOT NULL CHECK(channel IN ('feed','stories')), format TEXT NOT NULL,
      caption TEXT NOT NULL, image_path TEXT NOT NULL, image_url TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),
      media_id TEXT, permalink TEXT, published_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
  `);
  const selectDraft = db.prepare("SELECT id, market, week, date, channel, format, theme, caption, status, created_at AS createdAt, updated_at AS updatedAt FROM editorial_drafts WHERE id = ?");
  const event = db.prepare("INSERT INTO editorial_events (draft_id, action, note, created_at) VALUES (?, ?, ?, ?)");
  const now = () => new Date().toISOString();
  return {
    saveDrafts(drafts) {
      const insert = db.prepare(`INSERT INTO editorial_drafts
        (id,market,week,date,channel,format,theme,caption,status,created_at,updated_at)
        VALUES (@id,@market,@week,@date,@channel,@format,@theme,@caption,'draft',@now,@now)
        ON CONFLICT(id) DO NOTHING`);
      db.exec("BEGIN IMMEDIATE");
      try {
        for (const draft of drafts) {
          const timestamp = now();
          const result = insert.run({ ...draft, now: timestamp });
          if (Number(result.changes) > 0) event.run(draft.id, "created", null, timestamp);
        }
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      return drafts.map((draft) => mapDraft(selectDraft.get(draft.id)));
    },
    listDrafts(filters = {}) {
      let rows: DraftRow[];
      if (filters.market && filters.week) rows = db.prepare("SELECT id,market,week,date,channel,format,theme,caption,status,created_at AS createdAt,updated_at AS updatedAt FROM editorial_drafts WHERE market=? AND week=? ORDER BY date,id").all(filters.market, filters.week) as DraftRow[];
      else if (filters.market) rows = db.prepare("SELECT id,market,week,date,channel,format,theme,caption,status,created_at AS createdAt,updated_at AS updatedAt FROM editorial_drafts WHERE market=? ORDER BY week DESC,date,id").all(filters.market) as DraftRow[];
      else if (filters.week) rows = db.prepare("SELECT id,market,week,date,channel,format,theme,caption,status,created_at AS createdAt,updated_at AS updatedAt FROM editorial_drafts WHERE week=? ORDER BY date,id").all(filters.week) as DraftRow[];
      else rows = db.prepare("SELECT id,market,week,date,channel,format,theme,caption,status,created_at AS createdAt,updated_at AS updatedAt FROM editorial_drafts ORDER BY week DESC,date,id").all() as DraftRow[];
      return rows.map(mapDraft);
    },
    getDraft(id) { const row = selectDraft.get(id); return row ? mapDraft(row) : null; },
    editDraft(id, caption) {
      const existing = selectDraft.get(id) as DraftRow | undefined;
      if (!existing || existing.status === "approved") return null;
      const timestamp = now();
      db.exec("BEGIN IMMEDIATE");
      try {
        db.prepare("INSERT INTO editorial_revisions (draft_id,previous_caption,new_caption,created_at) VALUES (?,?,?,?)").run(id, existing.caption, caption, timestamp);
        db.prepare("UPDATE editorial_drafts SET caption=?,status='draft',updated_at=? WHERE id=?").run(caption, timestamp, id);
        event.run(id, "edited", null, timestamp);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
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
    saveCampaign(campaign) {
      const timestamp = now();
      db.prepare(`INSERT INTO instagram_campaigns
        (id,market,channel,format,caption,image_path,image_url,status,created_at,updated_at)
        VALUES (@id,@market,@channel,@format,@caption,@imagePath,@imageUrl,'draft',@now,@now)
        ON CONFLICT(id) DO NOTHING`).run({ ...campaign, now: timestamp });
      const row = db.prepare(`SELECT id,market,channel,format,caption,image_path AS imagePath,image_url AS imageUrl,
        status,media_id AS mediaId,permalink,published_at AS publishedAt,created_at AS createdAt,updated_at AS updatedAt
        FROM instagram_campaigns WHERE id=?`).get(campaign.id) as InstagramCampaign | undefined;
      if (!row) throw new Error("Campaign could not be persisted.");
      return row;
    },
    getCampaign(id) {
      return (db.prepare(`SELECT id,market,channel,format,caption,image_path AS imagePath,image_url AS imageUrl,
        status,media_id AS mediaId,permalink,published_at AS publishedAt,created_at AS createdAt,updated_at AS updatedAt
        FROM instagram_campaigns WHERE id=?`).get(id) as InstagramCampaign | undefined) ?? null;
    },
    markCampaignPublished(id, mediaId, permalink) {
      const timestamp = now();
      db.prepare(`UPDATE instagram_campaigns SET status='published',media_id=?,permalink=?,published_at=?,updated_at=?
        WHERE id=? AND status='draft'`).run(mediaId, permalink, timestamp, timestamp, id);
      const row = db.prepare(`SELECT id,market,channel,format,caption,image_path AS imagePath,image_url AS imageUrl,
        status,media_id AS mediaId,permalink,published_at AS publishedAt,created_at AS createdAt,updated_at AS updatedAt
        FROM instagram_campaigns WHERE id=?`).get(id) as InstagramCampaign | undefined;
      if (!row) throw new Error("Campaign not found.");
      return row;
    },
    history(id) {
      const events = db.prepare("SELECT id,draft_id AS draftId,action,note,created_at AS createdAt FROM editorial_events WHERE draft_id=? ORDER BY id").all(id) as EditorialEvent[];
      const revisions = db.prepare("SELECT previous_caption AS previousCaption,new_caption AS newCaption FROM editorial_revisions WHERE draft_id=? ORDER BY id").all(id) as Array<Pick<EditorialEvent, "previousCaption" | "newCaption">>;
      let revisionIndex = 0;
      return events.map((item) => {
        if (item.action !== "edited") return item;
        const revision = revisions[revisionIndex++];
        return revision ? { ...item, ...revision } : item;
      });
    },
    close() { db.close(); },
  };
}
