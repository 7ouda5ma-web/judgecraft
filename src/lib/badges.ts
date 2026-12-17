import { getDb } from "./db";
import { cairoDay, streakFor } from "./daily";
import { ensureProgressTables } from "./progress";

/**
 * Badges are computed from what the account actually did, never stored by hand:
 * lessons finished, quizzes passed, daily questions answered and the streak.
 * Every number here is read fresh, so a badge cannot be claimed without the work.
 */

export interface Badge {
  id: string;
  title: string;
  desc: string;
  now: number;
  target: number;
  earned: boolean;
}

function count(sql: string, ...params: unknown[]): number {
  const row = getDb().prepare(sql).get(...params) as { n: number } | undefined;
  return row?.n ?? 0;
}

export function badgesFor(userId: number | null): Badge[] {
  if (!userId) {
    return BADGE_DEFS.map((def) => ({ id: def.id, title: def.title, desc: def.desc, now: 0, target: def.target, earned: false }));
  }
  ensureProgressTables();
  const db = getDb();

  const lessonsDone = count("SELECT COUNT(*) AS n FROM material_progress WHERE user_id = ?", userId);
  const quizzesPassed = count(
    "SELECT COUNT(DISTINCT material_id) AS n FROM quiz_attempts WHERE user_id = ? AND passed = 1",
    userId,
  );
  const dailyAnswers = count("SELECT COUNT(*) AS n FROM daily_answers WHERE user_id = ?", userId);
  const streak = streakFor(userId, cairoDay());
  const finishedTracks = count(
    `SELECT COUNT(*) AS n FROM (
       SELECT m.box_id
       FROM materials m
       JOIN material_progress p ON p.material_id = m.id AND p.user_id = ?
       GROUP BY m.box_id
       HAVING COUNT(*) >= (SELECT COUNT(*) FROM materials m2 WHERE m2.box_id = m.box_id)
     )`,
    userId,
  );
  void db;

  const values: Record<string, number> = {
    first_lesson: lessonsDone,
    five_lessons: lessonsDone,
    full_track: finishedTracks,
    first_quiz: quizzesPassed,
    three_quizzes: quizzesPassed,
    daily_first: dailyAnswers,
    streak_7: streak,
    questions_50: dailyAnswers,
  };

  return BADGE_DEFS.map((def) => {
    const now = values[def.id] ?? 0;
    return { id: def.id, title: def.title, desc: def.desc, now, target: def.target, earned: now >= def.target };
  });
}

const BADGE_DEFS: Omit<Badge, "now" | "earned">[] = [
  { id: "first_lesson", title: "أول خطوة", desc: "خلصت أول درس على حسابك", target: 1 },
  { id: "five_lessons", title: "مثابر", desc: "خلصت خمس دروس", target: 5 },
  { id: "full_track", title: "مسار كامل", desc: "خلصت كل مواد مسار واحد", target: 1 },
  { id: "first_quiz", title: "أول نجاح", desc: "نجحت في كويز", target: 1 },
  { id: "three_quizzes", title: "جامع النجاح", desc: "نجحت في ثلاثة كويزات مختلفة", target: 3 },
  { id: "daily_first", title: "تحدي اليوم", desc: "جاوبت على أول سؤال يومي", target: 1 },
  { id: "streak_7", title: "أسبوع مشتعل", desc: "سبعة أيام متواصلة على المنصة", target: 7 },
  { id: "questions_50", title: "خمسين سؤال", desc: "جاوبت على خمسين سؤال يومي", target: 50 },
];
