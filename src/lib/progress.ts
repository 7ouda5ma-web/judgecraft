import { getDb } from "./db";

/**
 * Account-level continuity: what the student finished, what they scored,
 * and where they stopped last time. Everything here is keyed by user id so
 * the same email sees the same progress from any device.
 */

let tablesReady = false;

/** Exported so other modules can guarantee the continuity tables exist before reading them. */
export function ensureProgressTables() {
  if (tablesReady) return;
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS material_progress (
      user_id INTEGER NOT NULL,
      material_id INTEGER NOT NULL,
      done_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, material_id)
    );
    CREATE INDEX IF NOT EXISTS idx_material_progress_user ON material_progress(user_id);
    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      material_id INTEGER NOT NULL,
      quiz_id INTEGER NOT NULL,
      score_pct INTEGER NOT NULL DEFAULT 0,
      passed INTEGER NOT NULL DEFAULT 0,
      answers TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user ON quiz_attempts(user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS user_activity (
      user_id INTEGER PRIMARY KEY,
      kind TEXT NOT NULL DEFAULT '',
      href TEXT NOT NULL DEFAULT '',
      label TEXT NOT NULL DEFAULT '',
      updated_at INTEGER NOT NULL
    );
  `);
  tablesReady = true;
}

const now = () => Math.floor(Date.now() / 1000);

export function markMaterialDone(userId: number, materialId: number): void {
  ensureProgressTables();
  getDb()
    .prepare(
      `INSERT INTO material_progress (user_id, material_id, done_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id, material_id) DO UPDATE SET done_at = excluded.done_at`,
    )
    .run(userId, materialId, now());
}

export function unmarkMaterialDone(userId: number, materialId: number): void {
  ensureProgressTables();
  getDb().prepare("DELETE FROM material_progress WHERE user_id = ? AND material_id = ?").run(userId, materialId);
}

export function isMaterialDone(userId: number | null, materialId: number): boolean {
  if (!userId) return false;
  ensureProgressTables();
  const row = getDb()
    .prepare("SELECT 1 AS x FROM material_progress WHERE user_id = ? AND material_id = ?")
    .get(userId, materialId) as { x: number } | undefined;
  return Boolean(row);
}

/** Material ids the student finished inside one box. */
export function doneMaterialIds(userId: number | null, boxId: number): Set<number> {
  if (!userId) return new Set<number>();
  ensureProgressTables();
  const rows = getDb()
    .prepare(
      `SELECT p.material_id AS id FROM material_progress p
       JOIN materials m ON m.id = p.material_id
       WHERE p.user_id = ? AND m.box_id = ?`,
    )
    .all(userId, boxId) as { id: number }[];
  return new Set(rows.map((row) => row.id));
}

export function boxProgress(userId: number | null, boxId: number): { done: number; total: number } {
  ensureProgressTables();
  const total = (
    getDb().prepare("SELECT COUNT(*) AS n FROM materials WHERE box_id = ?").get(boxId) as { n: number }
  ).n;
  if (!userId) return { done: 0, total };
  const done = (
    getDb()
      .prepare(
        `SELECT COUNT(*) AS n FROM material_progress p
         JOIN materials m ON m.id = p.material_id
         WHERE p.user_id = ? AND m.box_id = ?`,
      )
      .get(userId, boxId) as { n: number }
  ).n;
  return { done, total };
}

export function recordQuizAttempt(
  userId: number,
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
      `INSERT INTO quiz_attempts (user_id, material_id, quiz_id, score_pct, passed, answers, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(userId, materialId, quizId, Math.round(scorePct), passed ? 1 : 0, JSON.stringify(answers), now());
}

export interface QuizAttemptRow {
  id: number;
  material_id: number;
  score_pct: number;
  passed: number;
  created_at: number;
  title_ar: string;
}

export function recentQuizAttempts(userId: number, limit = 10): QuizAttemptRow[] {
  ensureProgressTables();
  return getDb()
    .prepare(
      `SELECT q.id, q.material_id, q.score_pct, q.passed, q.created_at, COALESCE(m.title_ar, '') AS title_ar
       FROM quiz_attempts q LEFT JOIN materials m ON m.id = q.material_id
       WHERE q.user_id = ? ORDER BY q.created_at DESC LIMIT ?`,
    )
    .all(userId, limit) as QuizAttemptRow[];
}

/** The best score the student ever got on one material's quiz. */
export function bestQuizScore(userId: number | null, materialId: number): number | null {
  if (!userId) return null;
  ensureProgressTables();
  const row = getDb()
    .prepare("SELECT MAX(score_pct) AS best FROM quiz_attempts WHERE user_id = ? AND material_id = ?")
    .get(userId, materialId) as { best: number | null } | undefined;
  return row?.best ?? null;
}

export function touchActivity(userId: number | null, kind: string, href: string, label: string): void {
  if (!userId) return;
  ensureProgressTables();
  getDb()
    .prepare(
      `INSERT INTO user_activity (user_id, kind, href, label, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET kind = excluded.kind, href = excluded.href, label = excluded.label, updated_at = excluded.updated_at`,
    )
    .run(userId, kind, href, label.slice(0, 200), now());
}

export interface LastActivity {
  kind: string;
  href: string;
  label: string;
  updated_at: number;
}

export function lastActivity(userId: number | null): LastActivity | null {
  if (!userId) return null;
  ensureProgressTables();
  const row = getDb()
    .prepare("SELECT kind, href, label, updated_at FROM user_activity WHERE user_id = ?")
    .get(userId) as LastActivity | undefined;
  return row ?? null;
}

export interface ProgressOverview {
  lessonsDone: number;
  quizzesTaken: number;
  quizzesPassed: number;
}

export function progressOverview(userId: number | null): ProgressOverview {
  if (!userId) return { lessonsDone: 0, quizzesTaken: 0, quizzesPassed: 0 };
  ensureProgressTables();
  const db = getDb();
  const lessonsDone = (db.prepare("SELECT COUNT(*) AS n FROM material_progress WHERE user_id = ?").get(userId) as { n: number }).n;
  const quizzesTaken = (db.prepare("SELECT COUNT(*) AS n FROM quiz_attempts WHERE user_id = ?").get(userId) as { n: number }).n;
  const quizzesPassed = (
    db.prepare("SELECT COUNT(DISTINCT material_id) AS n FROM quiz_attempts WHERE user_id = ? AND passed = 1").get(userId) as { n: number }
  ).n;
  return { lessonsDone, quizzesTaken, quizzesPassed };
}
