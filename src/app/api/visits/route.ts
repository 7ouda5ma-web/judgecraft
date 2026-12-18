import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { recordVisit } from "@/lib/db";
import { clientIp } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/**
 * Called by the middleware for every page view, so the panel can show who
 * entered the site, from where, and how often. Anonymous visitors are counted
 * too — they simply have no email until they sign up.
 */
export async function POST(request: Request) {
  let body: { path?: string } = {};
  try {
    body = (await request.json()) as { path?: string };
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const path = String(body.path ?? "/").slice(0, 300);
  const cookie = request.headers.get("cookie") ?? "";
  const visitor = /(?:^|;\s*)jc_guest=([A-Za-z0-9_-]{16,64})/.exec(cookie)?.[1] ?? "";
  if (!visitor) return NextResponse.json({ ok: false }, { status: 204 });

  const user = await currentUser();
  recordVisit({
    visitor,
    path,
    ip: clientIp(request),
    ua: request.headers.get("user-agent") ?? "",
    userId: user?.id ?? null,
  });
  return NextResponse.json({ ok: true });
}
