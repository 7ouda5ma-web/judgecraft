import { getDb } from "./db";
import { ensureOwnedTables } from "./ownership";

/**
 * Account-level continuity: what the student finished, what they scored,
 * which questions they already answered, and where they stopped last time.
 *
 * Everything here is keyed by an owner string (`u:<account>` or `g:<visitor>`),
 * so a signed-in student's progress is read from the database and never from
 * the browser, and a visitor's work is kept until they sign up and then moved
 * onto the account.
 */

let tablesReady = false;

/** Exported so other modules can guarantee the continuity tables exist before reading them. */
export function ensureProgressTables() {
  if (tablesReady) return;
  ensureOwnedTables(getDb());
  tablesReady = true;
}

const now = () => Math.floor(Date.now() / 1000);

export function markMaterialDone(owner: string, materialId: number): void {
  ensureProgressTables();
  getDb()
    .prepare(
      `INSERT INTO material_progress (owner, material_id, done_at) VALUES (?, ?, ?)
       ON CONFLICT(owner, material_id) DO UPDATE SET done_at = excluded.done_at`,
    )
    .run(owner, materialId, now());
}

export function unmarkMaterialDone(owner: string, materialId: number): void {
  ensureProgressTables();
  getDb().prepare("DELETE FROM material_progress WHERE owner = ? AND material_id = ?").run(owner, materialId);
}

export function isMaterialDone(owner: string, materialId: number): boolean {
  if (!owner) return false;
  ensureProgressTables();
  const row = getDb()
    .prepare("SELECT 1 AS x FROM material_progress WHERE owner = ? AND material_id = ?")
    .get(owner, materialId) as { x: number } | undefined;
  return Boolean(row);
}

/** Material ids the student finished inside one box. */
export function doneMaterialIds(owner: string, boxId: number): Set<number> {
  if (!owner) return new Set<number>();
  ensureProgressTables();
  const rows = getDb()
    .prepare(
      `SELECT p.material_id AS id FROM material_progress p
       JOIN materials m ON m.id = p.material_id
       WHERE p.owner = ? AND m.box_id = ?`,
    )
    .all(owner, boxId) as { id: number }[];
  return new Set(rows.map((row) => row.id));
}

export function boxProgress(owner: string, boxId: number): { done: number; total: number } {
  ensureProgressTables();
  const total = (
    getDb().prepare("SELECT COUNT(*) AS n FROM materials WHERE box_id = ?").get(boxId) as { n: number }
  ).n;
  if (!owner) return { done: 0, total };
  const done = (
    getDb()
      .prepare(
        `SELECT COUNT(*) AS n FROM material_progress p
         JOIN materials m ON m.id = p.material_id
         WHERE p.owner = ? AND m.box_id = ?`,
      )
      .get(owner, boxId) as { n: number }
  ).n;
  return { done, total };
}

export function recordQuizAttempt(
  owner: string,
  materialId: number,
  scorePct: number,
  passed: boolean,
  answers: Record<string, number | string>,
): void {
  ensureProgressTables();
  const quiz = getDb().prepare("SELECT id FROM quizzes WHERE material_id = ?").get(materialId) as { id: number } | undefined;
  if (!quiz) return;
  const quizId = quiz.id;
  getDb()
    .prepare(
      `INSERT INTO quiz_attempts (owner, material_id, quiz_id, score_pct, passed, answers, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(owner, materialId, quizId, Math.round(scorePct), passed ? 1 : 0, JSON.stringify(answers), now());
}

export interface QuizAttemptRow {
  id: number;
  material_id: number;
  score_pct: number;
  passed: number;
  created_at: number;
  title_ar: string;
}

export function recentQuizAttempts(owner: string, limit = 10): QuizAttemptRow[] {
  ensureProgressTables();
  return getDb()
    .prepare(
      `SELECT q.id, q.material_id, q.score_pct, q.passed, q.created_at, COALESCE(m.title_ar, '') AS title_ar
       FROM quiz_attempts q LEFT JOIN materials m ON m.id = q.material_id
       WHERE q.owner = ? ORDER BY q.created_at DESC LIMIT ?`,
    )
    .all(owner, limit) as QuizAttemptRow[];
}

/** The best score the student ever got on one material's quiz. */
export function bestQuizScore(owner: string, materialId: number): number | null {
  if (!owner) return null;
  ensureProgressTables();
  const row = getDb()
    .prepare("SELECT MAX(score_pct) AS best FROM quiz_attempts WHERE owner = ? AND material_id = ?")
    .get(owner, materialId) as { best: number | null } | undefined;
  return row?.best ?? null;
}

export interface SavedAnswer {
  idx: number;
  given: number | string;
  correct: boolean;
}

/**
 * The answers this student already gave on one material's quiz. This is what
 * makes a question they solved still show as solved when they come back, from
 * this device or any other.
 */
export function savedQuizAnswers(owner: string, materialId: number): Map<number, SavedAnswer> {
  const answers = new Map<number, SavedAnswer>();
  if (!owner) return answers;
  ensureProgressTables();
  const rows = getDb()
    .prepare("SELECT question_idx, answer, correct FROM quiz_answers WHERE owner = ? AND material_id = ?")
    .all(owner, materialId) as { question_idx: number; answer: string; correct: number }[];
  for (const row of rows) {
    answers.set(row.question_idx, {
      idx: row.question_idx,
      given: decodeAnswer(row.answer),
      correct: row.correct === 1,
    });
  }
  return answers;
}

/**
 * Saves one answered question. Writing question by question (rather than
 * replacing the whole answer sheet) is what stops a second tab from wiping the
 * first tab's answers: each question only ever updates its own row.
 */
export function saveQuizAnswer(
  owner: string,
  materialId: number,
  idx: number,
  given: number | string,
  correct: boolean,
): void {
  if (!owner) return;
  ensureProgressTables();
  getDb()
    .prepare(
      `INSERT INTO quiz_answers (owner, material_id, question_idx, answer, correct, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(owner, material_id, question_idx) DO UPDATE SET
         answer = excluded.answer,
         correct = MAX(quiz_answers.correct, excluded.correct),
         updated_at = excluded.updated_at`,
    )
    .run(owner, materialId, idx, encodeAnswer(given), correct ? 1 : 0, now());
}

function encodeAnswer(value: number | string): string {
  return typeof value === "number" ? `n:${value}` : `s:${value}`;
}

function decodeAnswer(raw: string): number | string {
  if (raw.startsWith("n:")) {
    const number = Number(raw.slice(2));
    return Number.isFinite(number) ? number : raw.slice(2);
  }
  return raw.startsWith("s:") ? raw.slice(2) : raw;
}

export function touchActivity(owner: string, kind: string, href: string, label: string): void {
  if (!owner) return;
  ensureProgressTables();
  getDb()
    .prepare(
      `INSERT INTO user_activity (owner, kind, href, label, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(owner) DO UPDATE SET kind = excluded.kind, href = excluded.href, label = excluded.label, updated_at = excluded.updated_at`,
    )
    .run(owner, kind, href, label.slice(0, 200), now());
}

export interface LastActivity {
  kind: string;
  href: string;
  label: string;
  updated_at: number;
}

export function lastActivity(owner: string): LastActivity | null {
  if (!owner) return null;
  ensureProgressTables();
  const row = getDb()
    .prepare("SELECT kind, href, label, updated_at FROM user_activity WHERE owner = ?")
    .get(owner) as LastActivity | undefined;
  return row ?? null;
}

export interface ProgressOverview {
  lessonsDone: number;
  quizzesTaken: number;
  quizzesPassed: number;
}

export function progressOverview(owner: string): ProgressOverview {
  if (!owner) return { lessonsDone: 0, quizzesTaken: 0, quizzesPassed: 0 };
  ensureProgressTables();
  const db = getDb();
  const lessonsDone = (db.prepare("SELECT COUNT(*) AS n FROM material_progress WHERE owner = ?").get(owner) as { n: number }).n;
  const quizzesTaken = (db.prepare("SELECT COUNT(*) AS n FROM quiz_attempts WHERE owner = ?").get(owner) as { n: number }).n;
  const quizzesPassed = (
    db.prepare("SELECT COUNT(DISTINCT material_id) AS n FROM quiz_attempts WHERE owner = ? AND passed = 1").get(owner) as { n: number }
  ).n;
  return { lessonsDone, quizzesTaken, quizzesPassed };
}
