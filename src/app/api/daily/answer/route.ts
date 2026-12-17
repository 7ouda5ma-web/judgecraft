import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { cairoDay, gradeAnswer } from "@/lib/daily";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** Grades one daily quiz answer; the answer key stays on the server. */
export async function POST(request: Request) {
  const blocked = rateLimit(`daily:ip:${clientIp(request)}`, 60, 60_000);
  if (!blocked.ok) return NextResponse.json({ error: "محاولات كثيرة، استنى لحظة." }, { status: 429 });

  let body: { questionId?: number; answer?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }
  const questionId = Number(body.questionId);
  if (!Number.isInteger(questionId) || questionId <= 0) {
    return NextResponse.json({ error: "سؤال غير معروف." }, { status: 400 });
  }

  const graded = gradeAnswer(questionId, String(body.answer ?? ""));
  const user = await currentUser();
  if (user) {
    getDb()
      .prepare("INSERT INTO daily_answers (user_id, day, question_id, correct, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(user.id, cairoDay(), questionId, graded.correct ? 1 : 0, Math.floor(Date.now() / 1000));
  }
  return NextResponse.json(graded);
}
