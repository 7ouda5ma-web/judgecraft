import { NextResponse } from "next/server";
import { getDb, getSettings } from "@/lib/db";
import { createSession, hashPassword, isOwnerEmail, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const blocked = rateLimit(`register:ip:${ip}`, 5, 15 * 60_000);
  if (!blocked.ok) {
    return NextResponse.json({ error: "محاولات كثيرة. انتظر قليلًا." }, { status: 429 });
  }

  let body: { email?: string; password?: string; name?: string; setupCode?: string };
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

  // The owner role needs the configured address AND the one-time setup code from
  // the environment. An address alone is not proof of anything: anyone can type it.
  const setupCode = (process.env.ADMIN_SETUP_CODE || "").trim();
  const suppliedCode = (body.setupCode ?? "").trim();
  const wantsOwner = isOwnerEmail(email) || suppliedCode.length > 0;
  if (wantsOwner && (setupCode.length === 0 || suppliedCode !== setupCode || !isOwnerEmail(email))) {
    return NextResponse.json(
      { error: "بيانات المالك غير صحيحة. تحقّق من البريد ورمز الإعداد." },
      { status: 403 },
    );
  }
  const role = wantsOwner ? "owner" : "student";
  // Signups can be closed from the owner panel. The owner's own registration
  // stays open, otherwise closing signups could lock the owner out for good.
  const open = (getSettings().registration_open ?? "1") === "1";
  if (role === "student" && !open) {
    return NextResponse.json({ error: "التسجيل مغلق حاليًا. تواصل مع مسؤول المنصة." }, { status: 403 });
  }
  const info = db
    .prepare("INSERT INTO users (email, password_hash, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(email, hashPassword(password), name || email.split("@")[0], role, Math.floor(Date.now() / 1000));

  const { token } = createSession(Number(info.lastInsertRowid));
  const response = NextResponse.json({ ok: true, role });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return response;
}
