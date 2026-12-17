import { NextResponse } from "next/server";
import { createSession, hashPassword, isOwnerEmail, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { readGuestId } from "@/lib/identity";
import { adoptGuest } from "@/lib/visitors";
import { randomBytes } from "crypto";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

interface TokenInfo {
  aud?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  given_name?: string;
}

/**
 * One Tap sends the Google ID token straight here. The token is checked with
 * Google (audience, expiry, verified email) before any account is created or
 * signed in, so a forged payload cannot become a session.
 */
export async function POST(request: Request) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  if (!clientId) return NextResponse.json({ error: "الدخول بجوجل غير مُعدّ بعد." }, { status: 503 });

  const blocked = rateLimit(`onetap:ip:${clientIp(request)}`, 20, 60_000);
  if (!blocked.ok) return NextResponse.json({ error: "محاولات كثيرة." }, { status: 429 });

  let body: { credential?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }
  const credential = typeof body.credential === "string" ? body.credential : "";
  if (!credential) return NextResponse.json({ error: "بيانات جوجل ناقصة." }, { status: 400 });

  const verify = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!verify.ok) return NextResponse.json({ error: "تعذّر التحقق من حساب جوجل." }, { status: 401 });
  const info = (await verify.json()) as TokenInfo;

  if ((info.aud || "") !== clientId) return NextResponse.json({ error: "رمز جوجل مش للمنصة دي." }, { status: 401 });
  if (String(info.email_verified) !== "true") return NextResponse.json({ error: "الإيميل غير موثّق عند جوجل." }, { status: 401 });
  const email = (info.email || "").trim().toLowerCase();
  if (!email) return NextResponse.json({ error: "جوجل ما رجّعش إيميل." }, { status: 400 });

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
    const created = db
      .prepare("INSERT INTO users (email, password_hash, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(
        email,
        hashPassword(randomBytes(24).toString("base64url")),
        (info.name || info.given_name || email.split("@")[0]).slice(0, 60),
        role,
        Math.floor(Date.now() / 1000),
      );
    userId = Number(created.lastInsertRowid);
  }

  adoptGuest(userId, readGuestId(request.headers.get("cookie")));
  const { token } = createSession(userId);
  const response = NextResponse.json({ ok: true, role });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return response;
}
