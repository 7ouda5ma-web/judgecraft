import { NextResponse } from "next/server";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Temporary migration endpoint. The old service's console posts a copy of its
 * SQLite file here; this reads it read-only, extracts only the content tables
 * (never users or sessions) and leaves the result for /api/ingest/export to hand
 * back to the operator's machine. Both routes are gated by INGEST_TOKEN and are
 * removed once the migration is done.
 */
export async function POST(request: Request) {
  const token = process.env.INGEST_TOKEN || "";
  const supplied = new URL(request.url).searchParams.get("token") ?? "";
  if (!token || supplied !== token) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length < 1024) return NextResponse.json({ error: "too small", size: bytes.length }, { status: 400 });

  const dir = process.env.JUDGECRAFT_DATA_DIR || path.join(process.cwd(), "data");
  await mkdir(dir, { recursive: true });
  const source = path.join(dir, "old.db");
  await writeFile(source, bytes);

  const db = new Database(source, { readonly: true, fileMustExist: true });
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map(
    (row) => row.name,
  );

  const out: Record<string, unknown> = { tables, problems: [], tests: [], boxes: [], materials: [], quizzes: [] };

  if (tables.includes("problems")) {
    const problems = db.prepare("SELECT id, slug FROM problems").all() as { id: number; slug: string }[];
    const byId = new Map(problems.map((p) => [p.id, p.slug]));
    out.problems = problems;
    if (tables.includes("tests")) {
      const tests = db
        .prepare("SELECT problem_id, idx, input, expected, visible FROM tests ORDER BY problem_id, idx")
        .all() as { problem_id: number; idx: number; input: string; expected: string; visible: number }[];
      out.tests = tests.map((test) => ({
        slug: byId.get(test.problem_id) ?? null,
        idx: test.idx,
        input: test.input,
        expected: test.expected,
        visible: test.visible,
      }));
    }
  }

  if (tables.includes("boxes")) {
    out.boxes = db.prepare("SELECT slug, title_ar FROM boxes").all();
  }
  if (tables.includes("materials")) {
    out.materials = db
      .prepare(
        `SELECT m.id, b.slug AS box_slug, m.kind, m.title_ar, m.body_md, m.position
         FROM materials m JOIN boxes b ON b.id = m.box_id ORDER BY b.slug, m.position`,
      )
      .all();
  }
  if (tables.includes("quizzes")) {
    const quizzes = db.prepare("SELECT * FROM quizzes").all() as Record<string, unknown>[];
    const questions = tables.includes("quiz_questions")
      ? (db.prepare("SELECT * FROM quiz_questions ORDER BY quiz_id, idx").all() as Record<string, unknown>[])
      : [];
    out.quizzes = quizzes.map((quiz) => ({
      ...quiz,
      questions: questions.filter((question) => question.quiz_id === quiz.id),
    }));
  }
  db.close();

  await writeFile(path.join(dir, "extract.json"), JSON.stringify(out));
  return NextResponse.json({
    ok: true,
    size: bytes.length,
    tables,
    counts: {
      problems: (out.problems as unknown[]).length,
      tests: (out.tests as unknown[]).length,
      materials: (out.materials as unknown[]).length,
      quizzes: (out.quizzes as unknown[]).length,
    },
  });
}
