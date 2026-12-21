import { NextResponse } from "next/server";
import { getDb, getProblem, getSettings, getTests } from "@/lib/db";
import { GUEST_COOKIE, newGuestId, readGuestId } from "@/lib/identity";
import { currentUser } from "@/lib/auth";
import { ownerKey } from "@/lib/ownership";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import {
  askModel,
  buildCoachMessages,
  cannedQuestion,
  guardReply,
  questionSeed,
  type ChatTurn,
  type CoachContext,
} from "@/lib/socrates";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface Body {
  slug?: string;
  submissionId?: string | null;
  question?: string;
  history?: ChatTurn[];
}

interface SubmissionRow {
  id: string;
  guest_id: string;
  owner: string;
  problem_id: number;
  language: string;
  code: string;
  verdict: string;
  failed_idx: number | null;
  detail_ar: string;
}

const MAX_TURNS = 12;

export async function POST(request: Request) {
  const ip = clientIp(request);
  const guestId = readGuestId(request.headers.get("cookie")) ?? newGuestId();
  const signedIn = await currentUser();
  const owner = ownerKey(signedIn?.id ?? null, guestId);
  const setCookie = `${GUEST_COOKIE}=${guestId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`;
  const headers = { "set-cookie": setCookie };

  const blocked = [
    rateLimit(`coach:guest:${guestId}`, 12, 60_000),
    rateLimit(`coach:ip:${ip}`, 30, 60_000),
    rateLimit("coach:global", 60, 60_000),
  ].find((limit) => !limit.ok);
  if (blocked) {
    return NextResponse.json(
      { error: "تجاوزت عدد أسئلة سقراط المسموح في الدقيقة. انتظر قليلًا.", retryAfter: blocked.retryAfterSeconds },
      { status: 429, headers },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400, headers });
  }

  const question = (body.question ?? "").trim().slice(0, 800);
  if (question.length < 2) return NextResponse.json({ error: "اكتب سؤالك أولًا." }, { status: 400, headers });

  const slug = typeof body.slug === "string" ? body.slug : "";
  const problem = slug ? getProblem(slug) : null;
  if (!problem) return NextResponse.json({ error: "المسألة غير موجودة." }, { status: 404, headers });

  const history: ChatTurn[] = Array.isArray(body.history)
    ? body.history
        .filter((turn) => (turn.role === "user" || turn.role === "assistant") && typeof turn.content === "string")
        .slice(-8)
        .map((turn) => ({ role: turn.role, content: turn.content.slice(0, 1000) }))
    : [];

  const db = getDb();
  let submission: SubmissionRow | null = null;
  if (typeof body.submissionId === "string" && body.submissionId.length > 0) {
    const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(body.submissionId) as
      | SubmissionRow
      | undefined;
    // A guest may only coach their own submission.
    if (row && row.owner === owner) submission = row;
  }

  const turnCount = submission
    ? (
        db
          .prepare("SELECT COUNT(*) AS n FROM coach_messages WHERE submission_id = ? AND role = 'coach'")
          .get(submission.id) as { n: number }
      ).n
    : 0;
  const limit = Number(getSettings().socrates_limit) || MAX_TURNS;
  if (turnCount >= limit) {
    return NextResponse.json(
      {
        reply: "انتهت جلسة سقراط لهذا الإرسال. راجع خطواتك، أو أرسل حلًا جديدًا لتبدأ من جديد.",
        mode: "stub",
      },
      { headers },
    );
  }

  const context: CoachContext = {
    problemTitle: problem.title_ar,
    constraints: problem.constraints_ar,
    language: submission?.language ?? "غير معروف",
    verdict: submission?.verdict ?? "لم يُرسل بعد",
    code: submission?.code ?? "",
    detailAr: submission?.detail_ar ?? "لم يجرِ تصحيح بعد",
  };

  if (submission && submission.failed_idx !== null) {
    const test = getTests(problem.id).find((item) => item.idx === submission?.failed_idx);
    if (test) {
      context.failingInput = test.input;
      context.failingExpected = test.expected;
    }
  }

  const messages = buildCoachMessages(context, history, question);
  const { text, provider } = await askModel(messages);

  let reply: string;
  let mode: string;
  // A different submission starts the ladder at a different question, so two
  // students reading the coach do not see the same words every time.
  const seed = submission ? questionSeed(submission.id) : 0;
  if (!text) {
    reply = cannedQuestion(submission?.verdict ?? "DEFAULT", turnCount, seed);
    mode = "stub";
  } else {
    const guarded = guardReply(text, submission?.verdict ?? "DEFAULT", turnCount, seed);
    reply = guarded.reply;
    mode = guarded.ok ? "model" : "guard_fallback";
  }

  db.prepare(
    "INSERT INTO coach_messages (submission_id, guest_id, owner, role, content, turn, mode, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(submission?.id ?? null, guestId, owner, "user", question, turnCount, mode, Date.now());
  db.prepare(
    "INSERT INTO coach_messages (submission_id, guest_id, owner, role, content, turn, mode, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(submission?.id ?? null, guestId, owner, "coach", reply, turnCount, mode, Date.now());

  return NextResponse.json({ reply, mode, provider: provider ?? null }, { headers });
}
