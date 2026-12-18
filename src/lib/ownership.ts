import type Database from "better-sqlite3";

/**
 * Who owns a piece of progress.
 *
 * Every progress row is stamped with an owner string: `u:<id>` for a signed-in
 * account, `g:<guestId>` for a visitor who has not signed in yet. The account id
 * is the one that must survive a different device, a cleared browser and a
 * reinstall, so it is the account string that is written the moment someone is
 * signed in. The guest string only carries work until that person signs up, and
 * signing up moves every row from the guest string to the account string.
 */
export function ownerKey(userId: number | null, guestId: string | null): string {
  if (userId) return `u:${userId}`;
  return guestId ? `g:${guestId}` : "g:";
}

export function isAccountOwner(owner: string): boolean {
  return owner.startsWith("u:");
}

export function ownerUserId(owner: string): number | null {
  if (!owner.startsWith("u:")) return null;
  const id = Number(owner.slice(2));
  return Number.isInteger(id) && id > 0 ? id : null;
}

function tableExists(db: Database.Database, table: string): boolean {
  return Boolean(
    db.prepare("SELECT 1 AS yes FROM sqlite_master WHERE type = 'table' AND name = ?").get(table),
  );
}

function hasColumn(db: Database.Database, table: string, column: string): boolean {
  if (!tableExists(db, table)) return false;
  return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((row) => row.name === column);
}

/**
 * Creates the tables this layer owns and moves an older database onto the owner
 * column. Safe to call on every boot: each step checks the shape first, and the
 * one-time rewrite records itself in `meta`.
 */
export function ensureOwnedTables(db: Database.Database): void {
  const run = db.transaction(() => {
    // --- ratings: one row per owner, rebuilt from the guest-keyed table ---
    if (tableExists(db, "ratings") && hasColumn(db, "ratings", "guest_id")) {
      db.exec("ALTER TABLE ratings RENAME TO ratings_legacy");
      db.exec(`CREATE TABLE ratings (
        owner TEXT PRIMARY KEY,
        rating INTEGER NOT NULL DEFAULT 1200,
        peak INTEGER NOT NULL DEFAULT 1200,
        solved INTEGER NOT NULL DEFAULT 0,
        attempts INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      )`);
      db.exec(`INSERT INTO ratings (owner, rating, peak, solved, attempts, updated_at)
        SELECT owner, MAX(rating), MAX(peak), SUM(solved), SUM(attempts), MAX(updated_at) FROM (
          SELECT CASE WHEN u.id IS NOT NULL THEN 'u:' || u.id ELSE 'g:' || r.guest_id END AS owner,
                 r.rating AS rating, r.peak AS peak, r.solved AS solved, r.attempts AS attempts, r.updated_at AS updated_at
          FROM ratings_legacy r
          LEFT JOIN users u ON u.guest_id = r.guest_id AND COALESCE(u.role, 'student') <> 'guest'
        ) GROUP BY owner`);
      db.exec("DROP TABLE ratings_legacy");
      // The old index went with the old table, so it is made again here.
      db.exec("CREATE INDEX IF NOT EXISTS idx_ratings_rating ON ratings(rating DESC, solved DESC)");
    }
    db.exec(`CREATE TABLE IF NOT EXISTS ratings (
      owner TEXT PRIMARY KEY,
      rating INTEGER NOT NULL DEFAULT 1200,
      peak INTEGER NOT NULL DEFAULT 1200,
      solved INTEGER NOT NULL DEFAULT 0,
      attempts INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    )`);
    db.exec("CREATE INDEX IF NOT EXISTS idx_ratings_rating ON ratings(rating DESC, solved DESC)");

    // --- material_progress: owner + material ---
    if (tableExists(db, "material_progress") && !hasColumn(db, "material_progress", "owner")) {
      db.exec("ALTER TABLE material_progress RENAME TO material_progress_legacy");
      db.exec(`CREATE TABLE material_progress (
        owner TEXT NOT NULL,
        material_id INTEGER NOT NULL,
        done_at INTEGER NOT NULL,
        PRIMARY KEY (owner, material_id)
      )`);
      db.exec(`INSERT OR IGNORE INTO material_progress (owner, material_id, done_at)
        SELECT 'u:' || user_id, material_id, done_at FROM material_progress_legacy`);
      db.exec("DROP TABLE material_progress_legacy");
    }
    db.exec(`CREATE TABLE IF NOT EXISTS material_progress (
      owner TEXT NOT NULL,
      material_id INTEGER NOT NULL,
      done_at INTEGER NOT NULL,
      PRIMARY KEY (owner, material_id)
    )`);
    db.exec("CREATE INDEX IF NOT EXISTS idx_material_progress_owner ON material_progress(owner)");

    // --- user_activity: the "keep going from here" pointer ---
    if (tableExists(db, "user_activity") && !hasColumn(db, "user_activity", "owner")) {
      db.exec("ALTER TABLE user_activity RENAME TO user_activity_legacy");
      db.exec(`CREATE TABLE user_activity (
        owner TEXT PRIMARY KEY,
        kind TEXT NOT NULL DEFAULT '',
        href TEXT NOT NULL DEFAULT '',
        label TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL
      )`);
      db.exec(`INSERT OR IGNORE INTO user_activity (owner, kind, href, label, updated_at)
        SELECT 'u:' || user_id, kind, href, label, updated_at FROM user_activity_legacy`);
      db.exec("DROP TABLE user_activity_legacy");
    }
    db.exec(`CREATE TABLE IF NOT EXISTS user_activity (
      owner TEXT PRIMARY KEY,
      kind TEXT NOT NULL DEFAULT '',
      href TEXT NOT NULL DEFAULT '',
      label TEXT NOT NULL DEFAULT '',
      updated_at INTEGER NOT NULL
    )`);

    // --- quiz_attempts: keeps its history, gains the owner string ---
    if (tableExists(db, "quiz_attempts") && !hasColumn(db, "quiz_attempts", "owner")) {
      db.exec("ALTER TABLE quiz_attempts ADD COLUMN owner TEXT NOT NULL DEFAULT ''");
      db.exec("UPDATE quiz_attempts SET owner = 'u:' || user_id WHERE owner = '' AND user_id IS NOT NULL");
    }
    db.exec(`CREATE TABLE IF NOT EXISTS quiz_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner TEXT NOT NULL DEFAULT '',
      user_id INTEGER,
      material_id INTEGER NOT NULL,
      quiz_id INTEGER NOT NULL,
      score_pct INTEGER NOT NULL DEFAULT 0,
      passed INTEGER NOT NULL DEFAULT 0,
      answers TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    )`);
    db.exec("CREATE INDEX IF NOT EXISTS idx_quiz_attempts_owner ON quiz_attempts(owner, created_at DESC)");

    // --- one row per answered question: what makes a solved question stay solved ---
    db.exec(`CREATE TABLE IF NOT EXISTS quiz_answers (
      owner TEXT NOT NULL,
      material_id INTEGER NOT NULL,
      question_idx INTEGER NOT NULL,
      answer TEXT NOT NULL DEFAULT '',
      correct INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (owner, material_id, question_idx)
    )`);
    db.exec("CREATE INDEX IF NOT EXISTS idx_quiz_answers_owner ON quiz_answers(owner, material_id)");

    // --- daily activity and answers ---
    if (tableExists(db, "daily_activity") && !hasColumn(db, "daily_activity", "owner")) {
      db.exec("ALTER TABLE daily_activity RENAME TO daily_activity_legacy");
      db.exec(`CREATE TABLE daily_activity (
        owner TEXT NOT NULL,
        day TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (owner, day)
      )`);
      db.exec(`INSERT OR IGNORE INTO daily_activity (owner, day, created_at)
        SELECT 'u:' || user_id, day, created_at FROM daily_activity_legacy`);
      db.exec("DROP TABLE daily_activity_legacy");
    }
    db.exec(`CREATE TABLE IF NOT EXISTS daily_activity (
      owner TEXT NOT NULL,
      day TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (owner, day)
    )`);
    if (tableExists(db, "daily_answers") && !hasColumn(db, "daily_answers", "owner")) {
      db.exec("ALTER TABLE daily_answers ADD COLUMN owner TEXT NOT NULL DEFAULT ''");
      db.exec("UPDATE daily_answers SET owner = 'u:' || user_id WHERE owner = '' AND user_id IS NOT NULL");
    }
    db.exec(`CREATE TABLE IF NOT EXISTS daily_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner TEXT NOT NULL DEFAULT '',
      user_id INTEGER,
      day TEXT NOT NULL,
      question_id INTEGER NOT NULL,
      correct INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    )`);

    // --- judge tables: an owner next to the browser id they were written with ---
    for (const table of ["submissions", "mistakes", "coach_messages", "rating_history", "playground_runs", "contest_participants"]) {
      if (!tableExists(db, table)) continue;
      if (!hasColumn(db, table, "owner")) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN owner TEXT NOT NULL DEFAULT ''`);
      }
      if (hasColumn(db, table, "guest_id")) {
        db.exec(`UPDATE ${table} SET owner = 'g:' || guest_id WHERE owner = '' AND guest_id IS NOT NULL AND guest_id <> ''`);
        db.exec(`UPDATE ${table} SET owner = 'u:' || (SELECT u.id FROM users u WHERE u.guest_id = ${table}.guest_id AND COALESCE(u.role, 'student') <> 'guest')
                 WHERE owner LIKE 'g:%'
                   AND EXISTS (SELECT 1 FROM users u WHERE u.guest_id = ${table}.guest_id AND COALESCE(u.role, 'student') <> 'guest')`);
      } else if (hasColumn(db, table, "user_id")) {
        db.exec(`UPDATE ${table} SET owner = 'u:' || user_id WHERE owner = '' AND user_id IS NOT NULL`);
      }
    }
    backfillQuizAnswers(db);

    db.exec("CREATE INDEX IF NOT EXISTS idx_submissions_owner ON submissions(owner, created_at DESC)");
    db.exec("CREATE INDEX IF NOT EXISTS idx_mistakes_owner ON mistakes(owner, created_at DESC)");
    // Not unique on purpose: an older row and an account row can name the same
    // owner, and a failed migration would take the site down. A duplicate here
    // only means the entry is listed twice, never that a join is refused.
    db.exec("CREATE INDEX IF NOT EXISTS idx_contest_participants_owner ON contest_participants(contest_id, owner)");
  });
  run();
}

/**
 * Moves everything a browser did as a visitor onto the account that just signed
 * in. Called from every sign-in path (password, Google, one-tap) and from
 * signup, so a visitor's quiz answers, solved problems, rating, mistakes and
 * streak follow them instead of staying behind in the browser.
 *
 * Every step is idempotent: after the first run there is nothing left under the
 * guest string, so running it again changes nothing and cannot double-count.
 */
export function claimGuestWork(db: Database.Database, userId: number, guestId: string | null): void {
  if (!guestId) return;
  const guest = `g:${guestId}`;
  const account = `u:${userId}`;
  const run = db.transaction(() => {
    // Rows that are only ever appended or rewritten in place: just re-stamp them.
    for (const table of ["submissions", "mistakes", "coach_messages", "rating_history", "playground_runs", "quiz_attempts", "daily_answers", "contest_participants"]) {
      if (!tableExists(db, table)) continue;
      if (!hasColumn(db, table, "owner")) continue;
      db.prepare(`UPDATE ${table} SET owner = ? WHERE owner = ?`).run(account, guest);
    }

    db.prepare(
      `INSERT OR IGNORE INTO material_progress (owner, material_id, done_at)
       SELECT ?, material_id, done_at FROM material_progress WHERE owner = ?`,
    ).run(account, guest);
    db.prepare("DELETE FROM material_progress WHERE owner = ?").run(guest);

    db.prepare(
      `INSERT OR IGNORE INTO daily_activity (owner, day, created_at)
       SELECT ?, day, created_at FROM daily_activity WHERE owner = ?`,
    ).run(account, guest);
    db.prepare("DELETE FROM daily_activity WHERE owner = ?").run(guest);

    db.prepare(
      `INSERT OR IGNORE INTO user_activity (owner, kind, href, label, updated_at)
       SELECT ?, kind, href, label, updated_at FROM user_activity WHERE owner = ?`,
    ).run(account, guest);
    db.prepare("DELETE FROM user_activity WHERE owner = ?").run(guest);

    // A question answered on both sides keeps the answer that was ever right.
    db.prepare(
      `INSERT INTO quiz_answers (owner, material_id, question_idx, answer, correct, updated_at)
       SELECT ?, material_id, question_idx, answer, correct, updated_at FROM quiz_answers WHERE owner = ?
       ON CONFLICT(owner, material_id, question_idx) DO UPDATE SET
         answer = excluded.answer,
         correct = MAX(quiz_answers.correct, excluded.correct),
         updated_at = MAX(quiz_answers.updated_at, excluded.updated_at)`,
    ).run(account, guest);
    db.prepare("DELETE FROM quiz_answers WHERE owner = ?").run(guest);

    // Ratings add up: solved and attempts sum, the rating is the higher of the
    // two, and the peak is whichever was reached.
    const guestRating = db
      .prepare("SELECT rating, peak, solved, attempts, updated_at FROM ratings WHERE owner = ?")
      .get(guest) as { rating: number; peak: number; solved: number; attempts: number; updated_at: number } | undefined;
    if (guestRating) {
      const mine = db
        .prepare("SELECT rating, peak, solved, attempts, updated_at FROM ratings WHERE owner = ?")
        .get(account) as { rating: number; peak: number; solved: number; attempts: number; updated_at: number } | undefined;
      if (mine) {
        db.prepare("UPDATE ratings SET rating = ?, peak = ?, solved = ?, attempts = ?, updated_at = ? WHERE owner = ?").run(
          Math.max(mine.rating, guestRating.rating),
          Math.max(mine.peak, guestRating.peak),
          mine.solved + guestRating.solved,
          mine.attempts + guestRating.attempts,
          Math.max(mine.updated_at, guestRating.updated_at),
          account,
        );
      } else {
        db.prepare("UPDATE ratings SET owner = ? WHERE owner = ?").run(account, guest);
      }
      db.prepare("DELETE FROM ratings WHERE owner = ?").run(guest);
    }
  });
  run();
}

/**
 * Attempts made before per-question answers existed kept their answers inside
 * the attempt row. This reads them once and writes the per-question rows, so a
 * question a student solved last week still opens as solved.
 */
function backfillQuizAnswers(db: Database.Database): void {
  const done = db.prepare("SELECT value FROM meta WHERE key = 'quiz_answers_backfill'").get() as { value: string } | undefined;
  if (done) return;
  const attempts = db
    .prepare("SELECT owner, material_id, quiz_id, answers FROM quiz_attempts WHERE answers <> '{}' ORDER BY created_at ASC")
    .all() as { owner: string; material_id: number; quiz_id: number; answers: string }[];
  const keyFor = db.prepare("SELECT idx, type, correct, acceptable FROM quiz_questions WHERE quiz_id = ?");
  const upsert = db.prepare(
    `INSERT INTO quiz_answers (owner, material_id, question_idx, answer, correct, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(owner, material_id, question_idx) DO UPDATE SET
       answer = excluded.answer,
       correct = MAX(quiz_answers.correct, excluded.correct),
       updated_at = excluded.updated_at`,
  );
  const loose = (value: string) => value.trim().toLowerCase().replace(/^`+|`+$/g, "").replace(/\s+/g, " ");
  for (const attempt of attempts) {
    if (!attempt.owner) continue;
    let answers: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(attempt.answers) as unknown;
      if (parsed && typeof parsed === "object") answers = parsed as Record<string, unknown>;
    } catch {
      continue;
    }
    const questions = keyFor.all(attempt.quiz_id) as {
      idx: number;
      type: string;
      correct: string | null;
      acceptable: string;
    }[];
    for (const question of questions) {
      const given = answers[String(question.idx)];
      if (given === undefined || given === null) continue;
      let right = false;
      if (question.type === "short_answer") {
        let accepted: string[] = [];
        try {
          const parsed = JSON.parse(question.acceptable || "[]") as unknown;
          if (Array.isArray(parsed)) accepted = parsed.map((item) => String(item));
        } catch {
          accepted = [];
        }
        right = typeof given === "string" && accepted.some((candidate) => loose(candidate) === loose(given));
      } else {
        let key: number | null = null;
        try {
          const parsed = question.correct === null ? null : (JSON.parse(question.correct) as unknown);
          if (typeof parsed === "number") key = parsed;
        } catch {
          key = null;
        }
        right = key !== null && given === key;
      }
      const stored = typeof given === "number" ? `n:${given}` : `s:${String(given)}`;
      upsert.run(attempt.owner, attempt.material_id, question.idx, stored, right ? 1 : 0, Math.floor(Date.now() / 1000));
    }
  }
  db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('quiz_answers_backfill', '1')").run();
}
