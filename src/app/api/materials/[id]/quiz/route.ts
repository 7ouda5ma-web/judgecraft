import { NextResponse } from "next/server";
import { gradeQuiz } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { recordQuizAttempt, touchActivity } from "@/lib/progress";

export const dynamic = "force-dynamic";

/** Grades a quiz attempt. The answer key never leaves the server. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const materialId = Number(id);
  if (!Number.isInteger(materialId) || materialId <= 0) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  const raw = (body as { answers?: Record<string, unknown> } | null)?.answers ?? {};
  const answers: Record<string, number | string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "number" && Number.isInteger(value) && value >= 0) answers[key] = value;
    else if (typeof value === "string" && value.trim().length > 0) answers[key] = value.trim().slice(0, 200);
  }
  // A submit that arrives before the form holds any answer (a click during
  // hydration, a stale tab) must not be recorded as a failed attempt.
  if (Object.keys(answers).length === 0) {
    return NextResponse.json({ error: "أجب عن سؤال واحد على الأقل قبل الإرسال." }, { status: 400 });
  }
  const grade = gradeQuiz(materialId, answers);
  if (!grade) return NextResponse.json({ error: "not found" }, { status: 404 });
  // The attempt belongs to the account, not the browser: the same email sees it on any device.
  const user = await currentUser();
  if (user) {
    recordQuizAttempt(user.id, materialId, grade.score, grade.passed, answers);
    touchActivity(user.id, "quiz", `/materials/${materialId}#quiz`, `كويز — ${grade.score}%`);
  }
  return NextResponse.json({ ...grade, saved: Boolean(user) });
}
