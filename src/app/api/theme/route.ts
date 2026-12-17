import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { MODE_PALETTES } from "@/lib/theme";

export const dynamic = "force-dynamic";

/** Remembers the mode for this visitor, and for the account across devices. */
export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  const mode = String((raw as { mode?: unknown } | null)?.mode ?? "");
  if (mode !== "light" && mode !== "dark") return NextResponse.json({ error: "unknown mode" }, { status: 400 });
  const requested = String((raw as { palette?: unknown } | null)?.palette ?? "");
  const palette = MODE_PALETTES[mode].find((entry) => entry.id === requested)?.id ?? MODE_PALETTES[mode][0].id;

  const store = await cookies();
  store.set("jc_theme", mode, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "1",
    path: "/",
    maxAge: 365 * 86_400,
  });

  const user = await currentUser();
  if (user) {
    try {
      const db = getDb();
      const columns = db.prepare("PRAGMA table_info(users)").all() as { name: string }[];
      if (!columns.some((column) => column.name === "theme_mode")) {
        db.exec("ALTER TABLE users ADD COLUMN theme_mode TEXT NOT NULL DEFAULT ''");
      }
      if (!columns.some((column) => column.name === "theme_palette")) {
        db.exec("ALTER TABLE users ADD COLUMN theme_palette TEXT NOT NULL DEFAULT ''");
      }
      db.prepare("UPDATE users SET theme_mode = ?, theme_palette = ? WHERE id = ?").run(mode, palette, user.id);
    } catch {
      /* the cookie still carries the choice for this browser */
    }
  }
  store.set("jc_palette", palette, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "1",
    path: "/",
    maxAge: 365 * 86_400,
  });
  return NextResponse.json({ ok: true, mode, palette });
}
