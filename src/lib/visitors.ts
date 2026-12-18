import { getDb, isVisitorBlocked } from "./db";
import { claimGuestWork } from "./ownership";

export interface VisitorInfo {
  guestId: string;
  ip: string;
  userAgent: string;
  /** The name the visitor typed in the welcome box, when the cookie carries one. */
  name?: string;
}

/** A short, readable browser label from the user agent, not the whole string. */
export function shortAgent(userAgent: string): string {
  const ua = userAgent || "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : /Firefox\//.test(ua)
            ? "Firefox"
            : "متصفح";
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad|iOS/.test(ua)
      ? "iOS"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} · ${os}` : browser;
}

const SWEEP_KEY = "__jcVisitorSweep";
const SWEEP_INTERVAL_MS = 60 * 60_000;
const TOUCH_INTERVAL_S = 300;
const GUEST_TTL_DAYS = 30;

/**
 * One row per visitor, updated rather than inserted again. A visitor who is
 * already signed in is left alone: their row is the account row. Guests with no
 * activity for 30 days are removed, once an hour at most.
 */
export function trackVisitor(info: VisitorInfo): void {
  // The owner deleted this visitor on purpose: do not write the row again.
  if (isVisitorBlocked(info.guestId)) return;
  const db = getDb();
  const now = Math.floor(Date.now() / 1000);
  const ua = shortAgent(info.userAgent);

  // The name the visitor typed belongs to them: it is stored against their
  // visitor id, before anything that could fail, so the panel shows the person
  // and not the label the platform made up.
  const typed = (info.name || "").trim().slice(0, 40);
  if (typed) {
    db.prepare(
      `INSERT INTO guest_names (guest_id, name, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(guest_id) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at
       WHERE guest_names.name <> excluded.name`,
    ).run(info.guestId, typed, now);
  }

  const signedIn = db.prepare("SELECT id FROM users WHERE guest_id = ? AND role <> 'guest'").get(info.guestId);
  if (!signedIn) {
    const row = db
      .prepare("SELECT id, last_seen FROM users WHERE guest_id = ? AND role = 'guest'")
      .get(info.guestId) as { id: number; last_seen: number } | undefined;
    if (row) {
      if (now - row.last_seen >= TOUCH_INTERVAL_S) {
        db.prepare("UPDATE users SET last_seen = ?, last_ip = ?, ua = ?, visits = visits + 1 WHERE id = ?").run(
          now,
          info.ip,
          ua,
          row.id,
        );
      }
    } else {
      const label = typed || `زائر ${info.guestId.slice(0, 6)}`;
      try {
        db.prepare(
          `INSERT INTO users (email, password_hash, display_name, role, created_at, guest_id, last_ip, ua, first_seen, last_seen, visits, active)
           VALUES ('', '', ?, 'guest', ?, ?, ?, ?, ?, ?, 1, 1)`,
        ).run(label, now, info.guestId, info.ip, ua, now, now);
      } catch {
        /* users.email is unique, so only one guest row can live there */
      }
    }
  }

  const store = globalThis as { __jcVisitorSweep?: number };
  if (!store[SWEEP_KEY] || Date.now() - store[SWEEP_KEY] > SWEEP_INTERVAL_MS) {
    store[SWEEP_KEY] = Date.now();
    db.prepare("DELETE FROM users WHERE role = 'guest' AND last_seen < ?").run(now - GUEST_TTL_DAYS * 86_400);
  }
}

/**
 * When a guest creates an account or signs in, everything that browser did as a
 * visitor is moved onto the account: submissions, solved problems, rating,
 * mistakes, quiz answers, finished lessons and the daily streak. The visitor id
 * stays on the account row so visit history follows too, and the separate guest
 * row disappears.
 */
export function adoptGuest(userId: number, guestId: string | null): void {
  if (!guestId) return;
  const db = getDb();
  claimGuestWork(db, userId, guestId);
  const guestRow = db
    .prepare("SELECT id FROM users WHERE guest_id = ? AND role = 'guest'")
    .get(guestId) as { id: number } | undefined;
  db.prepare("UPDATE users SET guest_id = ? WHERE id = ?").run(guestId, userId);
  if (guestRow && guestRow.id !== userId) db.prepare("DELETE FROM users WHERE id = ?").run(guestRow.id);
}
