import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type EngagementStatus = "pending" | "reviewed" | "liked" | "skipped";
export type EngagementItem = {
  id: string;
  username: string;
  postUrl: string;
  note: string | null;
  status: EngagementStatus;
  createdAt: string;
  updatedAt: string;
};

export interface InstagramEngagementStore {
  add(input: { username: string; postUrl: string; note?: string }): EngagementItem;
  list(status?: EngagementStatus): EngagementItem[];
  updateStatus(id: string, status: EngagementStatus): EngagementItem | null;
  close(): void;
}

export function createSqliteInstagramEngagementStore(
  filePath = process.env.BAKEPRICE_ENGAGEMENT_DATABASE_PATH ?? "data/bakeprice-engagement.sqlite",
): InstagramEngagementStore {
  if (filePath !== ":memory:") mkdirSync(dirname(filePath), { recursive: true });
  const db = new DatabaseSync(filePath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS instagram_engagement_queue (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      post_url TEXT NOT NULL UNIQUE,
      note TEXT,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending','reviewed','liked','skipped')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_instagram_engagement_status
      ON instagram_engagement_queue(status, created_at DESC);
  `);
  const select = "SELECT id, username, post_url AS postUrl, note, status, created_at AS createdAt, updated_at AS updatedAt FROM instagram_engagement_queue";
  const map = (row: any): EngagementItem => row as EngagementItem;
  return {
    add(input) {
      const now = new Date().toISOString();
      const id = randomUUID();
      db.prepare(`INSERT INTO instagram_engagement_queue
        (id, username, post_url, note, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'pending', ?, ?)
        ON CONFLICT(post_url) DO NOTHING`).run(id, input.username.trim().replace(/^@/, ""), input.postUrl, input.note?.trim() || null, now, now);
      const row = db.prepare(`${select} WHERE post_url = ?`).get(input.postUrl);
      if (!row) throw new Error("Could not save Instagram opportunity.");
      return map(row);
    },
    list(status) {
      const rows = status
        ? db.prepare(`${select} WHERE status = ? ORDER BY created_at DESC`).all(status)
        : db.prepare(`${select} ORDER BY created_at DESC`).all();
      return rows.map(map);
    },
    updateStatus(id, status) {
      db.prepare("UPDATE instagram_engagement_queue SET status = ?, updated_at = ? WHERE id = ?")
        .run(status, new Date().toISOString(), id);
      const row = db.prepare(`${select} WHERE id = ?`).get(id);
      return row ? map(row) : null;
    },
    close() { db.close(); },
  };
}

/**
 * Builds AppleScript that opens Instagram in a new tab in Safari's existing
 * front window. If Safari has no window, it creates one. This uses the
 * operator's normal Safari profile and does not automate page interactions.
 */
export function buildSafariInstagramTabScript(): string {
  return `
tell application "Safari"
  activate
  if (count of windows) = 0 then
    make new document with properties {URL:"https://www.instagram.com/"}
  else
    tell front window
      set instagramTab to make new tab with properties {URL:"https://www.instagram.com/"}
      set current tab to instagramTab
    end tell
  end if
end tell
`.trim();
}

/** Opens Instagram in the existing Safari window (or creates one if needed). */
export async function openInstagramInSafari(): Promise<void> {
  if (process.platform !== "darwin") {
    throw new Error("A abertura automática do Safari só está disponível em macOS.");
  }
  await execFileAsync("osascript", ["-e", buildSafariInstagramTabScript()], { timeout: 10_000 });
}
