import { NextResponse } from "next/server";
import { getProblem, saveReflection, submissionForOwner } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { ownerKey } from "@/lib/ownership";
import { classifyReflection } from "@/lib/diagnose";
import { readGuestId } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

interface Body {
  submissionId?: string;
  note?: string;
}

/**
 * The reflection step of a failed attempt: the student explains what went wrong
 * in their own words, the model classifies that explanation into the same
 * mistake categories the judge uses, and the row lands in the mistakes table
 * where the weakness map reads it.
 */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guestId = readGuestId(request.headers.get("cookie"));
  const user = await currentUser();
  const owner = ownerKey(user?.id ?? null, guestId);
  const ip = clientIp(request);

  const fail = (status: number, error: string, retryAfter?: number) =>
    NextResponse.json({ error, retryAfter }, { status });

  if (!guestId && !user) return fail(400, "ابدأ من صفحة المسألة بعد إرسال محاولة.");

  const blocked = [
    rateLimit(`reflect:guest:${owner}`, 6, 60_000),
    rateLimit(`reflect:ip:${ip}`, 20, 60_000),
  ].find((limit) => !limit.ok);
  if (blocked) return fail(429, "تجاوزت عدد المحاولات المسموح. انتظر قليلًا ثم أعد الإرسال.", blocked.retryAfterSeconds);

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return fail(400, "طلب غير صالح.");
  }

  const submissionId = typeof body.submissionId === "string" ? body.submissionId : "";
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (!submissionId) return fail(400, "أرسل المحاولة أولًا ثم اشرح خطأك.");
  if (note.length < 12) return fail(400, "اكتب سطرين عن اللي حصل في محاولتك (١٢ حرف على الأقل).");
  if (note.length > 800) return fail(413, "الشرح أطول من الحد المسموح. اختصره في سطرين.");

  const problem = getProblem(slug);
  if (!problem) return fail(404, "المسألة غير موجودة.");

  const submission = submissionForOwner(submissionId, owner);
  if (!submission) return fail(404, "المحاولة غير موجودة.");
  if (submission.verdict === "AC") return fail(400, "المحاولة دي مقبولة، مفيش خطأ يتصنّف.");

  const reflection = await classifyReflection({
    title: problem.title_ar,
    statement: problem.statement_md ?? "",
    verdict: submission.verdict,
    note,
  });

  saveReflection({
    submissionId: submission.id,
    owner,
    problemId: problem.id,
    verdict: submission.verdict,
    category: reflection.category,
    diagnosis: reflection.diagnosis,
    source: reflection.source,
    studentNote: note.slice(0, 800),
  });

  return NextResponse.json({
    category: reflection.category,
    diagnosis: reflection.diagnosis,
    source: reflection.source,
  });
}
