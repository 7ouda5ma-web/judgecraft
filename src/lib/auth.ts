import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";

export const SESSION_COOKIE = "jc_session";
const SESSION_DAYS = 30;

export type Role = "student" | "owner";

export interface User {
  id: number;
  email: string;
  display_name: string;
  role: Role;
  rating: number;
  created_at: number;
}

/** scrypt with a per-user salt, stored as salt:hash in hex. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function createSession(userId: number): { token: string; expiresAt: number } {
  const token = randomBytes(32).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + SESSION_DAYS * 86_400;
  getDb().prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(
    token,
    userId,
    now,
    expiresAt,
  );
  return { token, expiresAt };
}

export function destroySession(token: string) {
  getDb().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export async function currentUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = getDb()
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.role, u.rating, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ? AND COALESCE(u.active, 1) = 1`,
    )
    .get(token, Math.floor(Date.now() / 1000)) as User | undefined;
  return row ?? null;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.COOKIE_SECURE === "1",
  path: "/",
  maxAge: SESSION_DAYS * 86_400,
};

/** The address in ADMIN_EMAIL is the only one that can hold the owner role. */
export function isOwnerEmail(email: string): boolean {
  const configured = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  return configured.length > 0 && email.trim().toLowerCase() === configured;
}

export function fingerprint(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}
