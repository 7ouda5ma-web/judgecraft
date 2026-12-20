import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { applyRating, findDuplicate, flagSubmission, getDb, getProblem, getTests, recordMistake } from "@/lib/db";
import { diagnoseMistake } from "@/lib/diagnose";
import { EXECUTION_PAUSED_AR, acquireSlot, executionPaused, judgeSubmission, releaseSlot, type Language } from "@/lib/judge";
import { GUEST_COOKIE, newGuestId, readGuestId } from "@/lib/identity";
import { currentUser } from "@/lib/auth";
import { ownerKey } from "@/lib/ownership";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface Body {
  language?: string;
  code?: string;
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ip = clientIp(request);
  const existingGuest = readGuestId(request.headers.get("cookie"));
  const guestId = existingGuest ?? newGuestId();
  // The account is the identity that has to survive a new device; the browser id
  // only carries a visitor's work until they sign up.
  const user = await currentUser();
  const owner = ownerKey(user?.id ?? null, guestId);
  const setCookie = existingGuest
    ? undefined
    : `${GUEST_COOKIE}=${guestId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`;
  const headers = setCookie ? { "set-cookie": setCookie } : undefined;

  const fail = (status: number, error: string, retryAfter?: number) =>
    NextResponse.json({ error, retryAfter }, { status, headers });

  if (executionPaused()) return fail(503, EXECUTION_PAUSED_AR);

  // A client that never returns its cookie gets a new guest id on every request,
  // so the per-visitor bucket falls back to the address. Generous for a student
  // working one problem, tight enough that nobody can hammer the runner.
  const identity = existingGuest ?? ip;
  const limits = [
    rateLimit(`submit:id:${identity}`, 5, 60_000),
    rateLimit(`submit:ip:${ip}`, 10, 60_000),
    rateLimit("submit:global", 30, 60_000),
  ];
  const blocked = limits.find((limit) => !limit.ok);
  if (blocked) return fail(429, "تجاوزت عدد المحاولات المسموح. انتظر قليلًا ثم أعد الإرسال.", blocked.retryAfterSeconds);

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return fail(400, "طلب غير صالح.");
  }

  const requested = typeof body.language === "string" ? body.language : "";
  const language = ["python", "cpp", "c", "java", "js"].includes(requested) ? (requested as Language) : null;
  const code = typeof body.code === "string" ? body.code : "";
  if (!language) return fail(400, "اللغة غير مدعومة. المتاح: python وcpp وc وjava وjs.");
  if (code.trim().length === 0) return fail(400, "أرسل كودًا أولًا.");
  if (code.length > 200_000) return fail(413, "الكود أطول من الحد المسموح.");

  const problem = getProblem(slug);
  if (!problem) return fail(404, "المسألة غير موجودة.");

  // Busy runner: wait in line for a short while instead of refusing outright.
  const queuedAt = Date.now();
  const slot = await acquireSlot();
  if (slot === "full") {
    return fail(429, "المصحّح مشغول والطابور مليان دلوقتي. استنى نص دقيقة وجرّب تاني.", 20);
  }
  if (slot === "timeout") {
    return fail(429, "المصحّح مشغول والطابور طويل. جرّب تاني بعد لحظات.", 10);
  }
  const queuedMs = Date.now() - queuedAt;

  const submissionId = randomUUID();
  const startedAt = Date.now();
  try {
    const tests = getTests(problem.id).map((test) => ({
      idx: test.idx,
      input: test.input,
      expected: test.expected,
      visible: test.visible,
    }));
    const result = await judgeSubmission({
      language: language as Language,
      code,
      tests,
      timeLimitMs: problem.time_limit_ms,
      memoryMb: problem.memory_limit_mb,
    });

    // The fingerprint ignores formatting so a resubmitted body is caught even
    // after re-indenting: comments, whitespace and blank lines are stripped.
    const normalized = code
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|\s)\/\/[^\n]*/g, "")
      .replace(/(^|\s)#[^\n]*/g, "")
      .replace(/\s+/g, "");
    const fingerprint = createHash("sha256").update(`${language}:${normalized}`).digest("hex");

    getDb()
      .prepare(
        `INSERT INTO submissions (id, guest_id, owner, problem_id, language, code, verdict, passed, total, runtime_ms, failed_idx, detail_ar, created_at, finished_at, fingerprint)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        submissionId,
        guestId,
        owner,
        problem.id,
        language,
        code,
        result.verdict,
        result.passed,
        result.total,
        result.runtimeMs,
        result.failedIdx,
        result.detailAr,
        startedAt,
        Date.now(),
        fingerprint,
      );

    const duplicate = findDuplicate(problem.id, fingerprint, submissionId);
    if (duplicate) {
      flagSubmission(submissionId, "duplicate", `same body as submission ${duplicate.id.slice(0, 8)} on this problem`);
    }

    if (result.verdict !== "AC") {
      // The diagnosis is what the weakness map groups on, so it is stored with
      // the submission. A provider failure falls back to a canned diagnosis.
      const failing = result.failedIdx ? tests.find((test) => test.idx === result.failedIdx) : undefined;
      const diagnosis = await diagnoseMistake({
        title: problem.title_ar,
        statement: problem.statement_md ?? "",
        verdict: result.verdict,
        failedInput: failing?.input,
        expected: failing?.expected,
      });
      recordMistake({
        submissionId,
        owner,
        problemId: problem.id,
        verdict: result.verdict,
        category: diagnosis.category,
        diagnosis: diagnosis.diagnosis,
        source: diagnosis.source,
      });
    }

    const rating = applyRating({
      owner,
      submissionId,
      problemId: problem.id,
      slug: problem.slug,
      verdict: result.verdict,
      difficulty: problem.difficulty,
    });

    return NextResponse.json({ id: submissionId, ...result, rating, queuedMs }, { headers });
  } catch {
    return fail(500, "حدث خطأ داخلي في المصحّح. أعد المحاولة.");
  } finally {
    releaseSlot();
  }
}
