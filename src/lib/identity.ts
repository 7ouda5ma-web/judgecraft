import { randomBytes } from "node:crypto";

export const GUEST_COOKIE = "jc_guest";

export function newGuestId(): string {
  return randomBytes(18).toString("base64url");
}

export function readGuestId(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === GUEST_COOKIE) {
      const value = rest.join("=");
      if (/^[A-Za-z0-9_-]{16,64}$/.test(value)) return value;
    }
  }
  return null;
}

export const guestCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.COOKIE_SECURE === "1",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};
