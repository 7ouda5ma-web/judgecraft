import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { createSession, sessionCookieOptions, SESSION_COOKIE, verifyPassword } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { readGuestId } from "@/lib/identity";
import { adoptGuest } from "@/lib/visitors";
import { linkVisits } from "@/lib/db";
import { notifyOwner } from "@/lib/notifications";

export const dynamic = "force-dynamic";

interface Row {
  id: number;
  password_hash: string;
  role: string;
  active: number;
  status: string;
  display_name: string;
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";

  // Five failures per address and IP, then a five minute cool-off.
  const limit = rateLimit(`login:${email}:${ip}`, 5, 5 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `محاولات دخول كثيرة. انتظر ${limit.retryAfterSeconds} ثانية.` },
      { status: 429 },
    );
  }

  const row = getDb().prepare("SELECT id, password_hash, role, active, COALESCE(status, 'active') AS status, display_name FROM users WHERE email = ?").get(email) as Row | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) {
    return NextResponse.json({ error: "البريد أو كلمة المرور غير صحيحة." }, { status: 401 });
  }
  if (row.status === "pending") {
    return NextResponse.json(
      { error: "حسابك مستني موافقة الإدارة. هنبعتلك الباسورد على إيميلك أول ما يتم الموافقة.", code: "pending" },
      { status: 403 },
    );
  }
  if (row.status === "rejected") {
    return NextResponse.json({ error: "طلب حسابك اترفض. كلّم مسؤول المنصة لو في حاجة.", code: "rejected" }, { status: 403 });
  }
  if (row.active === 0) {
    return NextResponse.json({ error: "هذا الحساب معطّل. تواصل مع مسؤول المنصة." }, { status: 403 });
  }

  notifyOwner(
    "login",
    `${row.display_name || email} دخل`,
    `${email} سجّل دخول دلوقتي.`,
    "/ops-7f21c9/users",
    `${row.display_name || email} signed in`,
  );
  const guestId = readGuestId(request.headers.get("cookie"));
  adoptGuest(row.id, guestId);
  // The visits this browser made before signing in belong to the account now.
  if (guestId) linkVisits(guestId, row.id);
  const { token } = createSession(row.id);
  const response = NextResponse.json({ ok: true, role: row.role });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return response;
}
