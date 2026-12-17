import { getDb } from "./db";
import { pushNotification } from "./push";
import type { User } from "./auth";

/**
 * In-platform notifications. One table serves both audiences: rows addressed to
 * "owner" are the platform's own activity feed, rows with a user_id belong to
 * one person, and rows with audience "all" are announcements every signed-in
 * account sees. The table is created on first use so an existing database picks
 * it up without a migration step.
 */
export type Audience = "owner" | "user" | "all";

export interface NotificationRow {
  id: number;
  audience: Audience;
  user_id: number | null;
  kind: string;
  title_ar: string;
  title_en: string;
  body_ar: string;
  href: string;
  read_at: number | null;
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
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(audience, user_id, created_at DESC);
  `);
  ready = true;
}

export function notify(input: {
  audience: Audience;
  userId?: number | null;
  kind: string;
  title: string;
  titleEn?: string;
  body?: string;
  href?: string;
}): void {
  try {
    ensure();
    const info = getDb()
      .prepare(
        "INSERT INTO notifications (audience, user_id, kind, title_ar, title_en, body_ar, href, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        input.audience,
        input.userId ?? null,
        input.kind,
        input.title,
        input.titleEn ?? "",
        input.body ?? "",
        input.href ?? "",
        Math.floor(Date.now() / 1000),
      );
    // The same event also goes out as a system notification, so a closed phone
    // still gets it. The English line is what the notification shows.
    pushNotification({
      audience: input.audience === "all" ? "owner" : input.audience,
      userId: input.userId ?? null,
      title: input.titleEn || input.title,
      body: input.body ?? "",
      url: input.href || "/notifications",
    });
    void info;
  } catch {
    /* a notification must never break the action it describes */
  }
}

export function notifyOwner(kind: string, title: string, body = "", href = "", titleEn = ""): void {
  notify({ audience: "owner", kind, title, titleEn, body, href });
}

export function notifyUser(userId: number, kind: string, title: string, body = "", href = ""): void {
  notify({ audience: "user", userId, kind, title, body, href });
}

/** The WHERE clause and arguments that select what one visitor may read. */
function scope(user: User | null): { where: string; args: (string | number)[] } {
  if (!user) return { where: "1 = 0", args: [] };
  if (user.role === "owner") return { where: "(audience = 'owner' OR audience = 'all')", args: [] };
  return { where: "(audience = 'all' OR (audience = 'user' AND user_id = ?))", args: [user.id] };
}

export function unreadCount(user: User | null): number {
  if (!user) return 0;
  try {
    ensure();
    const { where, args } = scope(user);
    const row = getDb()
      .prepare(`SELECT COUNT(*) AS n FROM notifications WHERE ${where} AND read_at IS NULL`)
      .get(...args) as { n: number };
    return row.n;
  } catch {
    return 0;
  }
}

export function listNotifications(user: User | null, limit = 60): NotificationRow[] {
  if (!user) return [];
  ensure();
  const { where, args } = scope(user);
  return getDb()
    .prepare(`SELECT * FROM notifications WHERE ${where} ORDER BY created_at DESC, id DESC LIMIT ?`)
    .all(...args, limit) as NotificationRow[];
}

export function markAllRead(user: User | null): void {
  if (!user) return;
  ensure();
  const { where, args } = scope(user);
  getDb()
    .prepare(`UPDATE notifications SET read_at = ? WHERE ${where} AND read_at IS NULL`)
    .run(Math.floor(Date.now() / 1000), ...args);
}
