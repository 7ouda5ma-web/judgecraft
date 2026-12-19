import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { EXECUTION_PAUSED_AR, executionPaused, acquireSlot, releaseSlot, runCustom, type Language } from "@/lib/judge";
import { GUEST_COOKIE, newGuestId, readGuestId } from "@/lib/identity";
import { ownerKey } from "@/lib/ownership";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const LANGUAGES = ["python", "cpp", "c", "java", "js"];
const TIME_LIMIT_MS = 2000;
const MEMORY_MB = 256;

/**
 * The playground runs whatever the visitor writes on the same isolated runner
 * the judge uses, with the same limits. Nothing is compared to an answer: the
 * output goes straight back. A run can be kept in the code history.
 */
export async function POST(request: Request) {
  const ip = clientIp(request);
  const guestId = readGuestId(request.headers.get("cookie")) ?? newGuestId();
  const setCookie = `${GUEST_COOKIE}=${guestId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`;
  const headers = { "set-cookie": setCookie };

  if (executionPaused()) {
    return NextResponse.json({ error: EXECUTION_PAUSED_AR }, { status: 503, headers });
  }

  const identity = readGuestId(request.headers.get("cookie")) ?? ip;
  const blocked = [
    rateLimit(`play:id:${identity}`, 15, 60_000),
    rateLimit(`play:ip:${ip}`, 30, 60_000),
    rateLimit("play:global", 60, 60_000),
  ].find((limit) => !limit.ok);
  if (blocked) {
    return NextResponse.json(
      { error: "تجاوزت عدد التشغيلات المسموح. انتظر قليلًا.", retryAfter: blocked.retryAfterSeconds },
      { status: 429, headers },
    );
  }

  let payload: { language?: string; code?: string; input?: string; save?: boolean };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400, headers });
  }

  const requested = typeof payload.language === "string" ? payload.language : "";
  if (!LANGUAGES.includes(requested)) {
    return NextResponse.json({ error: "اللغة غير مدعومة." }, { status: 400, headers });
  }
  const language = requested as Language;
  const code = typeof payload.code === "string" ? payload.code.slice(0, 60_000) : "";
  const input = typeof payload.input === "string" ? payload.input.slice(0, 100_000) : "";
  if (!code.trim()) return NextResponse.json({ error: "اكتب كودًا أولًا." }, { status: 400, headers });

  const slot = await acquireSlot();
  if (slot === "full" || slot === "timeout") {
    return NextResponse.json({ error: "المصحّح مشغول الآن، جرّب بعد لحظة.", retryAfter: 3 }, { status: 429, headers });
  }

  try {
    const result = await runCustom({ language, code, input, timeLimitMs: TIME_LIMIT_MS, memoryMb: MEMORY_MB });
    const user = await currentUser();

    let savedId: number | null = null;
    if (payload.save) {
      const info = getDb()
        .prepare(
          `INSERT INTO playground_runs (user_id, guest_id, owner, language, code, input, verdict, stdout, stderr, runtime_ms, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          user?.id ?? null,
          guestId,
          ownerKey(user?.id ?? null, guestId),
          language,
          code,
          input,
          result.verdict,
          result.stdout.slice(0, 20_000),
          result.stderr.slice(0, 4_000),
          Math.round(result.runtimeMs),
          Math.floor(Date.now() / 1000),
        );
      savedId = Number(info.lastInsertRowid);
    }

    return NextResponse.json({ ...result, savedId, signedIn: Boolean(user) }, { headers });
  } finally {
    releaseSlot();
  }
}
