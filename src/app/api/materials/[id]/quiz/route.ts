import { NextResponse } from "next/server";
import { gradeQuiz } from "@/lib/db";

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
  const grade = gradeQuiz(materialId, answers);
  if (!grade) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(grade);
}
