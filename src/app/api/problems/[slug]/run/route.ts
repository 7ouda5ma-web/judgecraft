import { NextResponse } from "next/server";
import { getProblem } from "@/lib/db";
import { EXECUTION_PAUSED_AR, executionPaused, acquireSlot, releaseSlot, runCustom, type Language } from "@/lib/judge";
import { GUEST_COOKIE, newGuestId, readGuestId } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ip = clientIp(request);
  const guestId = readGuestId(request.headers.get("cookie")) ?? newGuestId();
  const setCookie = `${GUEST_COOKIE}=${guestId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`;
  const headers = { "set-cookie": setCookie };

  if (executionPaused()) {
    return NextResponse.json({ error: EXECUTION_PAUSED_AR }, { status: 503, headers });
  }

  const identity = readGuestId(request.headers.get("cookie")) ?? ip;
  const blocked = [
    rateLimit(`run:id:${identity}`, 10, 60_000),
    rateLimit(`run:ip:${ip}`, 20, 60_000),
    rateLimit("run:global", 40, 60_000),
  ].find((limit) => !limit.ok);
  if (blocked) {
    return NextResponse.json(
      { error: "تجاوزت عدد التشغيلات المسموح. انتظر قليلًا.", retryAfter: blocked.retryAfterSeconds },
      { status: 429, headers },
    );
  }

  let payload: { language?: string; code?: string; input?: string };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400, headers });
  }

  const requested = typeof payload.language === "string" ? payload.language : "";
  const language = ["python", "cpp", "c", "java", "js"].includes(requested) ? (requested as Language) : null;
  if (!language) return NextResponse.json({ error: "اللغة غير مدعومة." }, { status: 400, headers });
  const code = typeof payload.code === "string" ? payload.code : "";
  const input = typeof payload.input === "string" ? payload.input.slice(0, 100_000) : "";
  if (!code.trim()) return NextResponse.json({ error: "أرسل كودًا أولًا." }, { status: 400, headers });

  const problem = getProblem(slug);
  if (!problem) return NextResponse.json({ error: "المسألة غير موجودة." }, { status: 404, headers });

  const slot = await acquireSlot();
  if (slot === "full" || slot === "timeout") {
    return NextResponse.json({ error: "المصحّح مشغول الآن.", retryAfter: 3 }, { status: 429, headers });
  }
  try {
    const result = await runCustom({
      language: language as Language,
      code,
      input,
      timeLimitMs: problem.time_limit_ms,
      memoryMb: problem.memory_limit_mb,
    });
    return NextResponse.json(result, { headers });
  } finally {
    releaseSlot();
  }
}
