import { createRequire } from "node:module";
import { getDb } from "./db";

// web-push ships CommonJS; a plain default import breaks the Turbopack build, so
// it is required at runtime and typed through the package's own types.
const requireCjs = createRequire(import.meta.url);
type WebPush = typeof import("web-push");
let webpush: WebPush | null = null;
try {
  const loaded = requireCjs("web-push") as WebPush & { default?: WebPush };
  webpush = (loaded.default ?? loaded) as WebPush;
} catch {
  webpush = null;
}

/**
 * Web Push. The VAPID keys live in the environment (VAPID_PUBLIC_KEY,
 * VAPID_PRIVATE_KEY, VAPID_SUBJECT); a browser that allowed notifications is
 * stored per user, and every notification row is mirrored to that browser so
 * the phone rings even with the app closed.
 */
let ready = false;
let configured = false;

function ensure() {
  if (ready) return;
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_push_user ON push_subscriptions(user_id);
  `);
  const publicKey = (process.env.VAPID_PUBLIC_KEY || "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (process.env.VAPID_SUBJECT || "mailto:no-reply@thejudgecraft.xyz").trim();
  if (publicKey && privateKey && webpush) {
    try {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      configured = true;
    } catch {
      configured = false;
    }
  }
  ready = true;
}

export function pushPublicKey(): string {
  ensure();
  return (process.env.VAPID_PUBLIC_KEY || "").trim();
}

export function pushReady(): boolean {
  ensure();
  return configured;
}

export function saveSubscription(userId: number, sub: { endpoint: string; keys?: { p256dh?: string; auth?: string } }): boolean {
  ensure();
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  if (!endpoint || !p256dh || !auth) return false;
  getDb()
    .prepare(
      "INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?) " +
        "ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth",
    )
    .run(userId, endpoint, p256dh, auth, Math.floor(Date.now() / 1000));
  return true;
}

export function dropSubscription(endpoint: string): void {
  ensure();
  getDb().prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").run(endpoint);
}

interface Payload {
  title: string;
  body?: string;
  url?: string;
}

async function sendTo(userIds: number[], payload: Payload): Promise<void> {
  ensure();
  if (!configured || !webpush || userIds.length === 0) return;
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id IN (${userIds.map(() => "?").join(",")})`,
    )
    .all(...userIds) as { endpoint: string; p256dh: string; auth: string }[];
  await Promise.all(
    rows.map(async (row) => {
      try {
        await webpush.sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify(payload),
          { TTL: 3600 },
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // 404/410 mean the browser threw the subscription away.
        if (status === 404 || status === 410) dropSubscription(row.endpoint);
      }
    }),
  );
}

/** Sends to every phone that allowed notifications, for a platform-wide release note. */
export function pushToAll(payload: Payload): void {
  try {
    ensure();
    if (!configured) return;
    const ids = (getDb().prepare("SELECT DISTINCT user_id AS id FROM push_subscriptions").all() as { id: number }[]).map((row) => row.id);
    if (ids.length === 0) return;
    void sendTo(ids, { title: payload.title, body: payload.body ?? "", url: payload.url ?? "/notifications" });
  } catch {
    /* a push must never break the action it describes */
  }
}

/** Sends to one member, and to every admin account that asked for alerts. */
export function pushNotification(input: { audience: "owner" | "user"; userId?: number | null; title: string; body?: string; url?: string }): void {
  try {
    ensure();
    if (!configured) return;
    const db = getDb();
    let targets: number[] = [];
    if (input.audience === "owner") {
      targets = (db.prepare("SELECT id FROM users WHERE role = 'owner'").all() as { id: number }[]).map((row) => row.id);
    } else if (input.userId) {
      targets = [input.userId];
    }
    if (targets.length === 0) return;
    void sendTo(targets, { title: input.title, body: input.body ?? "", url: input.url ?? "/notifications" });
  } catch {
    /* a push must never break the action it describes */
  }
}

export interface InactivePushStats {
  /** True when the VAPID keys are present, so a push can actually leave. */
  ready: boolean;
  /** Subscriptions whose owner has been quiet for longer than the window. */
  matched: number;
  sent: number;
  dropped: number;
}

/**
 * One short reminder for the people who allowed notifications and then went
 * quiet. Nothing is scheduled here: the caller decides when this runs, so the
 * platform carries no timer of its own.
 */
export async function pushToInactive(input: {
  hours?: number;
  limit?: number;
  title?: string;
  body?: string;
  url?: string;
  dry?: boolean;
}): Promise<InactivePushStats> {
  ensure();
  const hours = Math.min(24 * 30, Math.max(1, Math.floor(input.hours || 24)));
  const limit = Math.min(500, Math.max(1, Math.floor(input.limit || 200)));
  const since = Math.floor(Date.now() / 1000) - hours * 3600;
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT s.endpoint, s.p256dh, s.auth FROM push_subscriptions s
       JOIN users u ON u.id = s.user_id
       WHERE COALESCE(u.last_seen, 0) < ?
       ORDER BY u.last_seen ASC LIMIT ?`,
    )
    .all(since, limit) as { endpoint: string; p256dh: string; auth: string }[];
  const stats: InactivePushStats = { ready: configured, matched: rows.length, sent: 0, dropped: 0 };
  if (!configured || !webpush || input.dry) return stats;
  const payload = JSON.stringify({
    title: input.title || "JudgeCraft",
    body: input.body || "",
    url: input.url || "/problems",
  });
  for (const row of rows) {
    try {
      await webpush.sendNotification(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        payload,
        { TTL: 3600 },
      );
      stats.sent += 1;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      // 404/410 mean the browser threw the subscription away.
      if (status === 404 || status === 410) {
        dropSubscription(row.endpoint);
        stats.dropped += 1;
      }
    }
  }
  return stats;
}
