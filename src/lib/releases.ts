import { getDb } from "./db";
import { pushToAll } from "./push";

/**
 * «الجديد في المنصة»: a release note is one notification row with
 * audience "all" and kind "release", so every signed-in account sees it in the
 * same place as the rest of its notifications, and the same row is what the
 * owner's panel lists. Publishing also pushes to every phone that allowed
 * notifications, so a change lands the way a WhatsApp notification does.
 */
export interface ReleaseRow {
  id: number;
  title_ar: string;
  title_en: string;
  body_ar: string;
  href: string;
  created_at: number;
}

let ready = false;

function ensure() {
  if (ready) return;
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      audience TEXT NOT NULL DEFAULT 'user',
      user_id INTEGER,
      kind TEXT NOT NULL DEFAULT 'system',
      title_ar TEXT NOT NULL,
      body_ar TEXT NOT NULL DEFAULT '',
      href TEXT NOT NULL DEFAULT '',
      read_at INTEGER,
      title_en TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );
  `);
  ready = true;
}

export function publishRelease(input: {
  title: string;
  titleEn?: string;
  body?: string;
  href?: string;
  /** Real publish time in seconds; omitted for a note published now. */
  at?: number;
  push?: boolean;
}): number {
  ensure();
  const createdAt = input.at ?? Math.floor(Date.now() / 1000);
  const info = getDb()
    .prepare(
      "INSERT INTO notifications (audience, user_id, kind, title_ar, title_en, body_ar, href, created_at) VALUES ('all', NULL, 'release', ?, ?, ?, ?, ?)",
    )
    .run(input.title.slice(0, 160), (input.titleEn ?? "").slice(0, 160), (input.body ?? "").slice(0, 400), input.href ?? "/notifications", createdAt);
  if (input.push !== false) {
    pushToAll({
      title: input.titleEn || input.title,
      body: (input.body ?? "").slice(0, 180),
      url: input.href || "/notifications",
    });
  }
  return Number(info.lastInsertRowid);
}

export function listReleases(limit = 40): ReleaseRow[] {
  ensure();
  return getDb()
    .prepare("SELECT id, title_ar, title_en, body_ar, href, created_at FROM notifications WHERE kind = 'release' ORDER BY created_at DESC, id DESC LIMIT ?")
    .all(limit) as ReleaseRow[];
}
