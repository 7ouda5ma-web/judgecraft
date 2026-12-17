import { NextResponse } from "next/server";
import { createSession, hashPassword, isOwnerEmail, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { randomBytes } from "crypto";
import { readGuestId } from "@/lib/identity";
import { adoptGuest } from "@/lib/visitors";

export const dynamic = "force-dynamic";

const STATE_COOKIE = "jc_oauth_state";

interface GoogleProfile {
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
}

/**
 * Google sends the visitor back here. An existing email keeps its account, a
 * new one becomes a student, and the owner's address keeps the owner role.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const fail = (reason: string) => NextResponse.redirect(`${origin}/ops-7f21c9/signin?google=${reason}`, { status: 302 });

  const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) return fail("missing");

  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  const cookieState = (request.headers.get("cookie") || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${STATE_COOKIE}=`))
    ?.slice(STATE_COOKIE.length + 1);
  if (!code || !state || !cookieState || state !== cookieState) return fail("state");

  const redirectUri = `${origin}/api/auth/google/callback`;
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) return fail("token");
  const tokens = (await tokenResponse.json()) as { access_token?: string };
  if (!tokens.access_token) return fail("token");

  const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${tokens.access_token}` },
  });
  if (!profileResponse.ok) return fail("profile");
  const profile = (await profileResponse.json()) as GoogleProfile;
  const email = (profile.email || "").trim().toLowerCase();
  if (!email || profile.email_verified === false) return fail("email");

  const db = getDb();
  const role = isOwnerEmail(email) ? "owner" : "student";
  const existing = db.prepare("SELECT id, role FROM users WHERE email = ?").get(email) as
    | { id: number; role: string }
    | undefined;

  let userId: number;
  if (existing) {
    userId = existing.id;
    if (role === "owner" && existing.role !== "owner") {
      db.prepare("UPDATE users SET role = 'owner' WHERE id = ?").run(userId);
    }
  } else {
    // Google accounts get an unusable random password; they sign in with Google.
    const info = db
      .prepare("INSERT INTO users (email, password_hash, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(
        email,
        hashPassword(randomBytes(24).toString("base64url")),
        (profile.name || profile.given_name || email.split("@")[0]).slice(0, 60),
        role,
        Math.floor(Date.now() / 1000),
      );
    userId = Number(info.lastInsertRowid);
  }

  adoptGuest(userId, readGuestId(request.headers.get("cookie")));
  const { token } = createSession(userId);
  const response = NextResponse.redirect(role === "owner" ? `${origin}/ops-7f21c9` : `${origin}/`, { status: 302 });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  response.cookies.set(STATE_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
