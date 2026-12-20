import { randomBytes } from "node:crypto";
import { getDb } from "./db";

/**
 * The secret the daily reminder sender is called with.
 *
 * It is made once, on the first read, and kept in the settings table so the
 * owner can copy the ready-to-run command from the panel. The environment wins
 * when PUSH_SEND_KEY is set, so the key can live in Railway's variables
 * instead; either way it is never written into the code or the repository.
 */
const KEY_NAME = "push_send_key";

export function pushSendKey(): string {
  const db = getDb();
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(KEY_NAME) as { value: string } | undefined;
  if (row?.value) return row.value;
  const created = randomBytes(24).toString("base64url");
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING").run(KEY_NAME, created);
  const stored = db.prepare("SELECT value FROM settings WHERE key = ?").get(KEY_NAME) as { value: string };
  return stored.value;
}

/** The exact command a scheduler runs once a day. */
export function pushReminderCommand(key: string, siteUrl = "https://thejudgecraft.xyz"): string {
  return `curl -s -X POST "${siteUrl.replace(/\/+$/, "")}/api/push/send?hours=24" -H "x-push-key: ${key}"`;
}
