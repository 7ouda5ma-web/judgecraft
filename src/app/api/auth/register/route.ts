import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { createSession, hashPassword, isOwnerEmail, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const blocked = rateLimit(`register:ip:${ip}`, 5, 15 * 60_000);
  if (!blocked.ok) {
    return NextResponse.json({ error: "محاولات كثيرة. انتظر قليلًا." }, { status: 429 });
  }

  let body: { email?: string; password?: string; name?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  const name = (body.name ?? "").trim().slice(0, 60);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "أدخل بريدًا صحيحًا." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل." }, { status: 400 });
  }

  const db = getDb();
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) return NextResponse.json({ error: "هذا البريد مسجّل بالفعل." }, { status: 409 });

  const role = isOwnerEmail(email) ? "owner" : "student";
  const info = db
    .prepare("INSERT INTO users (email, password_hash, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(email, hashPassword(password), name || email.split("@")[0], role, Math.floor(Date.now() / 1000));

  const { token } = createSession(Number(info.lastInsertRowid));
  const response = NextResponse.json({ ok: true, role });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return response;
}
