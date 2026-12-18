import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { GUEST_COOKIE } from "@/lib/identity";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** The name a visitor gives us is remembered for a year, so the welcome can use it. */
const NAME_COOKIE = "jc_guest_name";

export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  const name = String((raw as { name?: unknown } | null)?.name ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
  if (name.length < 2) return NextResponse.json({ error: "name too short" }, { status: 400 });

  const store = await cookies();
  store.set(NAME_COOKIE, encodeURIComponent(name), {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "1",
    path: "/",
    maxAge: 365 * 86_400,
  });

  // The visitor's own row gets the name they typed, so the admin table shows the
  // person instead of the label the platform made up. The row is keyed by the
  // visitor id, not by an email: a guest has no email.
  const cookieHeader = request.headers.get("cookie") ?? "";
  const guestId =
    store.get(GUEST_COOKIE)?.value || /(?:^|;\s*)jc_guest=([A-Za-z0-9_-]{16,64})/.exec(cookieHeader)?.[1] || "";
  if (guestId) {
    try {
      const db = getDb();
      const row = db.prepare("SELECT id, role FROM users WHERE guest_id = ? LIMIT 1").get(guestId) as
        | { id: number; role: string }
        | undefined;
      if (row) {
        // An account keeps its own name; only a guest row is renamed.
        if (row.role === "guest") db.prepare("UPDATE users SET display_name = ? WHERE id = ?").run(name, row.id);
      } else {
        // The name can arrive before the first tracked page view wrote the row.
        const now = Math.floor(Date.now() / 1000);
        db.prepare(
          `INSERT INTO users (email, password_hash, display_name, role, created_at, guest_id, first_seen, last_seen, visits, active)
           VALUES ('', '', ?, 'guest', ?, ?, ?, ?, 1, 1)`,
        ).run(name, now, guestId, now, now);
      }
    } catch {
      /* the cookie still carries the name for the greeting */
    }
  }
  return NextResponse.json({ ok: true, name });
}
