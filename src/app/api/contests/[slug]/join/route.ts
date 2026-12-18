import { NextResponse } from "next/server";
import { contestState, getContest, joinContest } from "@/lib/db";
import { GUEST_COOKIE, newGuestId, readGuestId } from "@/lib/identity";
import { currentUser } from "@/lib/auth";
import { ownerKey } from "@/lib/ownership";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const existing = readGuestId(request.headers.get("cookie"));
  const guestId = existing ?? newGuestId();
  const user = await currentUser();
  const owner = ownerKey(user?.id ?? null, guestId);
  const cookie = existing
    ? undefined
    : `${GUEST_COOKIE}=${guestId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`;
  const headers = cookie ? { "set-cookie": cookie } : undefined;

  const limited = rateLimit(`join:${guestId}:${clientIp(request)}`, 10, 60_000);
  if (!limited.ok) return NextResponse.json({ error: "محاولات كثيرة، انتظر قليلًا." }, { status: 429, headers });

  const contest = getContest(slug);
  if (!contest) return NextResponse.json({ error: "المسابقة غير موجودة." }, { status: 404, headers });
  if (contestState(contest) === "ended") {
    return NextResponse.json({ error: "المسابقة انتهت." }, { status: 400, headers });
  }
  joinContest(contest.id, owner);
  return NextResponse.json({ ok: true, joined: true }, { headers });
}
