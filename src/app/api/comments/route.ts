import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { addComment, COMMENT_KINDS, type CommentKind } from "@/lib/comments";
import { getMaterial, getProblem } from "@/lib/db";
import { ownerKey } from "@/lib/ownership";
import { GUEST_COOKIE, newGuestId, readGuestId } from "@/lib/identity";

export const dynamic = "force-dynamic";

interface Body {
  kind?: string;
  target?: string;
  body?: string;
}

/**
 * Writing a comment needs an account: a visitor reads, a student writes.
 *
 * Everything below the account check is a parameterised insert in the comments
 * table, with a length cap and a per-account rate limit so nobody can flood a
 * problem page.
 */
export async function POST(request: Request) {
  const user = await currentUser();
  const guestId = readGuestId(request.headers.get("cookie")) ?? newGuestId();
  const headers = {
    "set-cookie": `${GUEST_COOKIE}=${guestId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`,
  };
  if (!user) {
    return NextResponse.json({ error: "سجّل دخول الأول، وبعدها تقدر تكتب كومنت." }, { status: 401, headers });
  }

  const ip = clientIp(request);
  const blocked = [
    rateLimit(`comment:user:${user.id}`, 4, 60_000),
    rateLimit(`comment:ip:${ip}`, 12, 60_000),
    rateLimit("comment:global", 40, 60_000),
  ].find((limit) => !limit.ok);
  if (blocked) {
    return NextResponse.json(
      { error: "كتبت كومنتات كتير في وقت قصير. استنى دقيقة وجرّب تاني.", retryAfter: blocked.retryAfterSeconds },
      { status: 429, headers },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400, headers });
  }

  const kind = (body.kind ?? "") as CommentKind;
  if (!COMMENT_KINDS.includes(kind)) {
    return NextResponse.json({ error: "نوع الكومنت غير معروف." }, { status: 400, headers });
  }
  const target = (body.target ?? "").trim();
  if (kind === "problem" && !getProblem(target)) {
    return NextResponse.json({ error: "المسألة غير موجودة." }, { status: 404, headers });
  }
  if (kind === "material" && !getMaterial(Number(target))) {
    return NextResponse.json({ error: "الدرس غير موجود." }, { status: 404, headers });
  }
  if (kind === "idea" && target !== "site") {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400, headers });
  }

  const result = addComment({
    kind,
    target: kind === "idea" ? "site" : target,
    owner: ownerKey(user.id, guestId),
    authorName: user.display_name || "طالب",
    body: body.body ?? "",
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400, headers });
  return NextResponse.json({ ok: true, id: result.id }, { status: 201, headers });
}
