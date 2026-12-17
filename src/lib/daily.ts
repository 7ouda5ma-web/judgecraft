import { getDb } from "./db";

/** The Cairo calendar day as YYYY-MM-DD; the daily challenge rolls over at Cairo midnight. */
export function cairoDay(at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

function dayNumber(day: string): number {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
}

export interface DailyProblem {
  id: number;
  slug: string;
  title_ar: string;
  difficulty: string;
  points: number;
}

/** One problem per day: the same for everyone, and the same all day long. */
export function problemOfDay(day: string): DailyProblem | null {
  const db = getDb();
  const rows = db.prepare("SELECT id, slug, title_ar, difficulty, points FROM problems ORDER BY id").all() as DailyProblem[];
  if (rows.length === 0) return null;
  const seed = dayNumber(day) * 2654435761;
  return rows[Math.abs(seed) % rows.length];
}

export interface DailyQuestion {
  id: number;
  prompt: string;
  options: string[];
  type: string;
}

/**
 * Four multiple-choice questions for the day. The pick is deterministic, so the
 * quiz is the same for everyone all day and rotates tomorrow. Problems in the
 * bank carry no topic tags yet, so the set comes from the curriculum bank as a
 * whole rather than from the topics a student has finished.
 */
export function dailyQuestions(_guestId: string | null, day: string): DailyQuestion[] {
  const db = getDb();
  type Row = { id: number; prompt: string; options: string; type: string };
  const rows = db
    .prepare(
      `SELECT id, prompt, options, type FROM quiz_questions
       WHERE type = 'mcq' AND options <> '[]' AND prompt <> ''
       ORDER BY ((id * ?) % 457), id LIMIT 4`,
    )
    .all(dayNumber(day)) as Row[];

  return rows.map((row) => {
    let options: string[] = [];
    try {
      const parsed = JSON.parse(row.options) as unknown;
      if (Array.isArray(parsed)) options = parsed.map((item) => String(item));
    } catch {
      options = [];
    }
    return { id: row.id, prompt: row.prompt, options, type: row.type };
  });
}

/** How many days in a row the student showed up, counting back from today (or yesterday). */
export function streakFor(userId: number | null, day: string): number {
  if (!userId) return 0;
  const rows = getDb()
    .prepare("SELECT day FROM daily_activity WHERE user_id = ? ORDER BY day DESC LIMIT 400")
    .all(userId) as { day: string }[];
  const days = new Set(rows.map((row) => row.day));
  let cursor = day;
  if (!days.has(cursor)) {
    const yesterday = new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    if (!days.has(yesterday)) return 0;
    cursor = yesterday;
  }
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = new Date(Date.parse(`${cursor}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  }
  return streak;
}

export function markToday(userId: number, day: string): void {
  getDb()
    .prepare("INSERT INTO daily_activity (user_id, day, created_at) VALUES (?, ?, ?) ON CONFLICT(user_id, day) DO NOTHING")
    .run(userId, day, Math.floor(Date.now() / 1000));
}

/** Grades one answer on the server; the key never reaches the browser. */
export function gradeAnswer(questionId: number, answer: string): { correct: boolean; explanation: string } {
  const row = getDb()
    .prepare("SELECT correct, acceptable, explanation FROM quiz_questions WHERE id = ?")
    .get(questionId) as { correct: string | null; acceptable: string; explanation: string } | undefined;
  if (!row) return { correct: false, explanation: "" };
  let acceptable: string[] = [];
  try {
    const parsed = JSON.parse(row.acceptable || "[]") as unknown;
    if (Array.isArray(parsed)) acceptable = parsed.map((item) => String(item).trim().toLowerCase());
  } catch {
    acceptable = [];
  }
  const given = answer.trim().toLowerCase();
  const correct = (row.correct ?? "").trim().toLowerCase() === given || acceptable.includes(given);
  return { correct, explanation: row.explanation || "" };
}
