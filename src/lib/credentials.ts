import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { getDb } from "./db";

/**
 * Passwords are permanent: a member's password is generated once, hashed for
 * sign-in, and kept in a second copy encrypted with AES-256-GCM so the platform
 * can send the same password again when the member asks for it. The key lives
 * in the environment (CRED_KEY) and never in the database or the repo, so a
 * stolen database file alone does not expose a password.
 */
let ready = false;

function ensure() {
  if (ready) return;
  const db = getDb();
  const columns = (db.prepare("PRAGMA table_info(users)").all() as { name: string }[]).map((c) => c.name);
  if (!columns.includes("password_enc")) {
    db.exec("ALTER TABLE users ADD COLUMN password_enc TEXT NOT NULL DEFAULT ''");
  }
  if (!columns.includes("status")) {
    db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
  }
  ready = true;
}

export function ensureCredentialColumns(): void {
  ensure();
}

function key(): Buffer | null {
  const raw = (process.env.CRED_KEY || "").trim();
  if (raw.length < 16) return null;
  return createHash("sha256").update(raw).digest();
}

/** True when the deployment has a usable key, so the UI can say so honestly. */
export function credentialsReady(): boolean {
  return key() !== null;
}

export function encryptPassword(plain: string): string {
  const secret = key();
  if (!secret) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${body.toString("base64")}`;
}

export function decryptPassword(stored: string): string | null {
  const secret = key();
  if (!secret || !stored.startsWith("v1:")) return null;
  try {
    const [, ivB64, tagB64, bodyB64] = stored.split(":");
    const decipher = createDecipheriv("aes-256-gcm", secret, Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(bodyB64, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function saveEncryptedPassword(userId: number, plain: string): void {
  ensure();
  getDb().prepare("UPDATE users SET password_enc = ? WHERE id = ?").run(encryptPassword(plain), userId);
}

/** The password to send back: the stored encrypted copy, never a new one. */
export function revealPassword(userId: number): string | null {
  ensure();
  const row = getDb().prepare("SELECT password_enc FROM users WHERE id = ?").get(userId) as
    | { password_enc: string }
    | undefined;
  if (!row || !row.password_enc) return null;
  return decryptPassword(row.password_enc);
}

export function setStatus(userId: number, status: "pending" | "active" | "rejected"): void {
  ensure();
  getDb().prepare("UPDATE users SET status = ? WHERE id = ?").run(status, userId);
}

export function statusOf(userId: number): string {
  ensure();
  const row = getDb().prepare("SELECT status FROM users WHERE id = ?").get(userId) as { status: string } | undefined;
  return row?.status ?? "active";
}
