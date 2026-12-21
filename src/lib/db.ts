import Database from "better-sqlite3";
import { TOPIC_ALIASES, matchingTopics, textMatches } from "./search";
import { TRACK_VIDEOS } from "./videos";
import { canonicalTopic, topicSlugs } from "./topics-ar";
import { ensureOwnedTables } from "./ownership";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { PROBLEMS } from "./content/problems";
import generatedTests from "./content/tests.generated.json";
import legacyBank from "./content/legacy-bank.json";
import legacyCurriculum from "./content/legacy-curriculum.json";
import hints from "./content/hints.json";

export type Difficulty = "easy" | "medium" | "hard";

export interface ProblemRow {
  id: number;
  slug: string;
  title_ar: string;
  title_en: string;
  difficulty: Difficulty;
  topics: string[];
  statement_md: string;
  statement_en: string;
  constraints_ar: string;
  constraints_en: string;
  editorial_ar: string;
  editorial_en: string;
  time_limit_ms: number;
  memory_limit_mb: number;
  starter_py: string;
  starter_cpp: string;
  starter_c: string;
  starter_java: string;
  reference_py: string;
  reference_cpp: string;
  hint1_ar: string;
  hint1_en: string;
  hint2_ar: string;
  hint2_en: string;
  position: number;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS problems (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  topics TEXT NOT NULL,
  statement_md TEXT NOT NULL,
  statement_en TEXT NOT NULL DEFAULT '',
  constraints_ar TEXT NOT NULL DEFAULT '',
  constraints_en TEXT NOT NULL DEFAULT '',
  editorial_ar TEXT NOT NULL DEFAULT '',
  editorial_en TEXT NOT NULL DEFAULT '',
  time_limit_ms INTEGER NOT NULL DEFAULT 2000,
  memory_limit_mb INTEGER NOT NULL DEFAULT 256,
  starter_py TEXT NOT NULL DEFAULT '',
  starter_cpp TEXT NOT NULL DEFAULT '',
  starter_c TEXT NOT NULL DEFAULT '',
  starter_java TEXT NOT NULL DEFAULT '',
  reference_py TEXT NOT NULL DEFAULT '',
  reference_cpp TEXT NOT NULL DEFAULT '',
  hint1_ar TEXT NOT NULL DEFAULT '',
  hint1_en TEXT NOT NULL DEFAULT '',
  hint2_ar TEXT NOT NULL DEFAULT '',
  hint2_en TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  problem_id INTEGER NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  input TEXT NOT NULL,
  expected TEXT NOT NULL,
  visible INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_tests_problem ON tests(problem_id, idx);
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  guest_id TEXT NOT NULL,
  owner TEXT NOT NULL DEFAULT '',
  problem_id INTEGER NOT NULL REFERENCES problems(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  code TEXT NOT NULL,
  verdict TEXT NOT NULL,
  passed INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  runtime_ms INTEGER NOT NULL DEFAULT 0,
  failed_idx INTEGER,
  detail_ar TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  finished_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_submissions_guest ON submissions(guest_id, created_at DESC);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student',
  rating INTEGER NOT NULL DEFAULT 1200,
  created_at INTEGER NOT NULL
);

-- One row per page view, so the panel can show who came, when, and how often.
-- visitor is the first-party id from the jc_guest cookie; user_id fills in the
-- moment that person signs up or signs in, and the older rows are linked too.
CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  path TEXT NOT NULL,
  visitor TEXT NOT NULL,
  ip TEXT NOT NULL DEFAULT '',
  ua TEXT NOT NULL DEFAULT '',
  user_id INTEGER
);
CREATE INDEX IF NOT EXISTS idx_visits_visitor ON visits(visitor, ts);
-- The name a visitor typed in the welcome box, one row per visitor id. It lives
-- here and not on users because a guest has no email and users.email is unique,
-- so only one guest row can exist there at a time.
CREATE TABLE IF NOT EXISTS guest_names (
  guest_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_visits_ts ON visits(ts);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS boxes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title_ar TEXT NOT NULL,
  subtitle_ar TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  box_id INTEGER NOT NULL REFERENCES boxes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  body_md TEXT NOT NULL DEFAULT '',
  problem_slug TEXT,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_materials_box ON materials(box_id, position);
CREATE TABLE IF NOT EXISTS coach_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id TEXT,
  guest_id TEXT NOT NULL,
  owner TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  turn INTEGER NOT NULL DEFAULT 0,
  mode TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coach_sub ON coach_messages(submission_id, id);
CREATE TABLE IF NOT EXISTS quizzes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title_ar TEXT NOT NULL DEFAULT '',
  pass_pct INTEGER NOT NULL DEFAULT 60,
  time_limit_min INTEGER
);
CREATE TABLE IF NOT EXISTS quiz_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  type TEXT NOT NULL DEFAULT 'mcq',
  prompt TEXT NOT NULL DEFAULT '',
  options TEXT NOT NULL DEFAULT '[]',
  correct TEXT,
  acceptable TEXT NOT NULL DEFAULT '[]',
  explanation TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz ON quiz_questions(quiz_id, idx);
CREATE TABLE IF NOT EXISTS contests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title_ar TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS contest_participants (
  contest_id INTEGER NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  guest_id TEXT NOT NULL,
  owner TEXT NOT NULL DEFAULT '',
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (contest_id, guest_id)
);
CREATE TABLE IF NOT EXISTS contest_problems (
  contest_id INTEGER NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  problem_slug TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (contest_id, problem_slug)
);
CREATE TABLE IF NOT EXISTS ratings (
  owner TEXT PRIMARY KEY,
  rating INTEGER NOT NULL DEFAULT 1200,
  peak INTEGER NOT NULL DEFAULT 1200,
  solved INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rating_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guest_id TEXT NOT NULL,
  owner TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL,
  delta INTEGER NOT NULL,
  problem_slug TEXT NOT NULL DEFAULT '',
  verdict TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rating_history_guest ON rating_history(guest_id, id);
CREATE INDEX IF NOT EXISTS idx_ratings_rating ON ratings(rating DESC, solved DESC);
CREATE TABLE IF NOT EXISTS uploads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  byte_size INTEGER NOT NULL DEFAULT 0,
  content BLOB NOT NULL,
  uploaded_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS track_videos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  box_slug TEXT NOT NULL,
  youtube_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  UNIQUE(box_slug, youtube_id)
);
CREATE TABLE IF NOT EXISTS mistakes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id TEXT NOT NULL DEFAULT '',
  guest_id TEXT NOT NULL DEFAULT '',
  owner TEXT NOT NULL DEFAULT '',
  problem_id INTEGER NOT NULL,
  verdict TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'other',
  diagnosis TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'fallback',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mistakes_guest ON mistakes(guest_id, created_at DESC);
CREATE TABLE IF NOT EXISTS submission_flags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'duplicate',
  detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_flags_sub ON submission_flags(submission_id);
CREATE TABLE IF NOT EXISTS admin_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL DEFAULT '',
  target TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS daily_activity (
  owner TEXT NOT NULL,
  day TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (owner, day)
);
CREATE TABLE IF NOT EXISTS daily_answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  owner TEXT NOT NULL DEFAULT '',
  day TEXT NOT NULL,
  question_id INTEGER NOT NULL,
  correct INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS playground_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  guest_id TEXT NOT NULL DEFAULT '',
  owner TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL,
  code TEXT NOT NULL,
  input TEXT NOT NULL DEFAULT '',
  verdict TEXT NOT NULL DEFAULT '',
  stdout TEXT NOT NULL DEFAULT '',
  stderr TEXT NOT NULL DEFAULT '',
  runtime_ms INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

declare global {
  // eslint-disable-next-line no-var
  var __jcDb: Database.Database | undefined;
}

function dataDir(): string {
  const dir = process.env.JUDGECRAFT_DATA_DIR || path.join(process.cwd(), "data");
  mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * Bumped whenever the seeded content changes shape or grows. A database built by
 * an older version has its content tables rebuilt on open, so a deploy never
 * leaves a stale bank or curriculum behind. Submissions keep their own rows.
 */
const CONTENT_VERSION = "5";

function open(): Database.Database {
  const db = new Database(path.join(dataDir(), "judgecraft.db"));
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  ensureColumns(db);
  ensureOwnedTables(db);
  purgeGuestIdentities(db);
  syncContent(db);
  scrubLegacyCredits(db);
  syncTrackVideos(db, TRACK_VIDEOS);
  openPendingAccounts(db);
  return db;
}

/**
 * A first visit creates a row of its own so the site can greet the person and
 * carry their work until they sign up. Those rows are not accounts, and the
 * boards must only ever name accounts: this deletes every one of them, once,
 * along with everything recorded under the visitor key, so nothing is left
 * behind as an orphan row. It records itself in `meta` and never runs again.
 */
function purgeGuestIdentities(db: Database.Database): void {
  const done = db.prepare("SELECT value FROM meta WHERE key = 'guest_identities_purged'").get() as
    | { value: string }
    | undefined;
  if (done) return;
  const exists = (table: string): boolean =>
    Boolean(db.prepare("SELECT 1 AS yes FROM sqlite_master WHERE type = 'table' AND name = ?").get(table));
  const columns = (table: string): string[] =>
    (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((row) => row.name);
  // A delete this wide is worth one copy of the database first, kept beside it
  // on the volume in case anything ever has to be looked at again.
  try {
    db.prepare("VACUUM INTO ?").run(path.join(path.dirname(db.name), "judgecraft.before-guest-purge.db"));
  } catch {
    /* the cleanup still goes ahead when a copy cannot be written */
  }
  const removed = db.transaction(() => {
    const guests = db.prepare("SELECT id, guest_id FROM users WHERE role = 'guest'").all() as {
      id: number;
      guest_id: string | null;
    }[];
    const ids = guests.map((row) => row.id);
    // Everything a visitor did is stamped with the visitor key, so the key is
    // enough to find it even when the row itself went away long ago.
    for (const table of [
      "ratings",
      "submissions",
      "mistakes",
      "coach_messages",
      "rating_history",
      "playground_runs",
      "quiz_attempts",
      "quiz_answers",
      "daily_activity",
      "daily_answers",
      "contest_participants",
      "material_progress",
      "user_activity",
      "comments",
    ]) {
      if (!exists(table) || !columns(table).includes("owner")) continue;
      db.prepare(`DELETE FROM ${table} WHERE owner LIKE 'g:%'`).run();
    }
    if (exists("submission_flags")) {
      db.prepare("DELETE FROM submission_flags WHERE submission_id NOT IN (SELECT id FROM submissions)").run();
    }
    if (ids.length) {
      const marks = ids.map(() => "?").join(",");
      for (const table of ["notifications", "push_subscriptions", "visits"]) {
        if (!exists(table) || !columns(table).includes("user_id")) continue;
        db.prepare(`DELETE FROM ${table} WHERE user_id IN (${marks})`).run(...ids);
      }
    }
    // The name a visitor typed belongs to that visitor and goes with them; a
    // name already carried onto an account stays on the account.
    if (exists("guest_names")) {
      db.prepare(
        "DELETE FROM guest_names WHERE guest_id NOT IN (SELECT guest_id FROM users WHERE role <> 'guest' AND guest_id IS NOT NULL)",
      ).run();
    }
    db.prepare("DELETE FROM users WHERE role = 'guest'").run();
    db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('guest_identities_purged', ?)").run(String(ids.length));
    return ids.length;
  })();
  console.log(`[judgecraft] visitor identities removed: ${removed}`);
}

/**
 * Some lesson and problem text came over from an earlier prototype that stamped
 * its own name and address on every entry. The JSON the content is seeded from is
 * clean; this rewrites the copies an existing database already holds, so a deploy
 * does not have to rebuild the content tables (which would also drop the owner's
 * own materials) just to delete a line of text. It runs once and records that it
 * ran, so it costs nothing after the first request.
 */
const SCRUB_VERSION = "2";

/**
 * Signup stopped waiting for an approval, so every account still marked pending
 * is opened once, here, instead of staying locked out of a flow that no longer
 * has an approver in it. It runs once and records that it ran.
 */
function openPendingAccounts(db: Database.Database) {
  const done = db.prepare("SELECT value FROM meta WHERE key = 'pending_accounts_opened'").get() as
    | { value: string }
    | undefined;
  if (done) return;
  db.prepare("UPDATE users SET status = 'active' WHERE status = 'pending'").run();
  db.prepare("INSERT INTO meta (key, value) VALUES ('pending_accounts_opened', '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
}

function scrubLegacyCredits(db: Database.Database) {
  const done = db.prepare("SELECT value FROM meta WHERE key = 'legacy_credit_scrub'").get() as
    | { value: string }
    | undefined;
  if (done?.value === SCRUB_VERSION) return;

  const credit = /\s*·\s*المصدر:[^*]*\*|\n\n\*(?:المصدر|منقول من)[^*]*\*/g;
  const renames: [RegExp, string][] = [
    [/THE FUTURE Code Lab/g, "JudgeCraft"],
    [/on THE FUTURE!/g, "on JudgeCraft!"],
    [/THE FUTURE\*\*/g, "JudgeCraft**"],
    [/THE FUTURE Weekly Algorithm Sprint/g, "JudgeCraft Weekly Algorithm Sprint"],
    [
      /print 1-based indices "i j" \(0-indexed accepted if ordered\? No: print 0-based "i j" with i < j\)/g,
      'print the 0-based indices "i j" with i < j',
    ],
  ];
  const clean = (text: string) => {
    let out = text.replace(credit, "");
    for (const [pattern, replacement] of renames) out = out.replace(pattern, replacement);
    return out;
  };

  const tables: [string, string[]][] = [
    [
      "problems",
      ["title_ar", "title_en", "statement_md", "statement_en", "constraints_ar", "constraints_en", "editorial_ar", "editorial_en"],
    ],
    ["materials", ["title_ar", "body_md"]],
    ["boxes", ["title_ar", "subtitle_ar", "description_ar"]],
    ["quizzes", ["title_ar"]],
    ["quiz_questions", ["prompt", "options", "correct", "acceptable", "explanation"]],
  ];

  const run = db.transaction(() => {
    for (const [table, columns] of tables) {
      const match = columns
        .map((column) => `${column} LIKE '%ai.studio%' OR ${column} LIKE '%THE FUTURE%' OR ${column} LIKE '%0-indexed accepted%'`)
        .join(" OR ");
      const rows = db.prepare(`SELECT id, ${columns.join(", ")} FROM ${table} WHERE ${match}`).all() as Record<
        string,
        unknown
      >[];
      if (rows.length === 0) continue;
      const update = db.prepare(`UPDATE ${table} SET ${columns.map((column) => `${column} = ?`).join(", ")} WHERE id = ?`);
      for (const row of rows) update.run(...columns.map((column) => clean(String(row[column] ?? ""))), row.id);
    }
    db.prepare(
      `INSERT INTO meta (key, value) VALUES ('legacy_credit_scrub', '${SCRUB_VERSION}') ` + "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run();
  });
  run();
}

/** Adds columns that a database created by an older release is missing. */
function ensureColumns(db: Database.Database) {
  const columns = (table: string) =>
    (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((row) => row.name);
  if (!columns("materials").includes("upload_id")) {
    db.exec("ALTER TABLE materials ADD COLUMN upload_id INTEGER");
  }
  if (!columns("submissions").includes("fingerprint")) {
    db.exec("ALTER TABLE submissions ADD COLUMN fingerprint TEXT");
  }
  if (!columns("contest_problems").includes("points")) {
    db.exec("ALTER TABLE contest_problems ADD COLUMN points INTEGER NOT NULL DEFAULT 100");
  }
  for (const [name, ddl] of [
    ["guest_id", "TEXT"],
    ["last_ip", "TEXT NOT NULL DEFAULT ''"],
    ["ua", "TEXT NOT NULL DEFAULT ''"],
    ["first_seen", "INTEGER NOT NULL DEFAULT 0"],
    ["last_seen", "INTEGER NOT NULL DEFAULT 0"],
    ["visits", "INTEGER NOT NULL DEFAULT 0"],
  ] as [string, string][]) {
    if (!columns("users").includes(name)) db.exec(`ALTER TABLE users ADD COLUMN ${name} ${ddl}`);
  }
  if (!columns("users").includes("active")) {
    db.exec("ALTER TABLE users ADD COLUMN active INTEGER NOT NULL DEFAULT 1");
  }
  if (!columns("problems").includes("starter_c")) {
    db.exec("ALTER TABLE problems ADD COLUMN starter_c TEXT NOT NULL DEFAULT ''");
  }
  if (!columns("problems").includes("starter_java")) {
    db.exec("ALTER TABLE problems ADD COLUMN starter_java TEXT NOT NULL DEFAULT ''");
  }
  if (!columns("mistakes").includes("student_note")) {
    db.exec("ALTER TABLE mistakes ADD COLUMN student_note TEXT NOT NULL DEFAULT ''");
  }
  // Accounts created by a visitor wait for the owner's approval, and the password
  // is kept in an encrypted second copy so the same one can be sent again.
  if (!columns("users").includes("status")) {
    db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
  }
  if (!columns("users").includes("password_enc")) {
    db.exec("ALTER TABLE users ADD COLUMN password_enc TEXT NOT NULL DEFAULT ''");
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      audience TEXT NOT NULL DEFAULT 'user',
      user_id INTEGER,
      kind TEXT NOT NULL DEFAULT 'system',
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL DEFAULT '',
      body_ar TEXT NOT NULL DEFAULT '',
      href TEXT NOT NULL DEFAULT '',
      read_at INTEGER,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(audience, user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS blocked_visitors (
      visitor TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      by TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS admin_grants (
      email TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      created_by TEXT NOT NULL DEFAULT ''
    );
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS translations (
      key TEXT PRIMARY KEY,
      out TEXT NOT NULL,
      at INTEGER NOT NULL
    );
  `);
  if (!columns("notifications").includes("title_en")) {
    db.exec("ALTER TABLE notifications ADD COLUMN title_en TEXT NOT NULL DEFAULT ''");
  }
  if (!columns("mistakes").includes("reflected_at")) {
    db.exec("ALTER TABLE mistakes ADD COLUMN reflected_at INTEGER NOT NULL DEFAULT 0");
  }
  // The two-level hint on a problem: the first gives the direction, the second
  // gets closer to the approach. Neither ever carries code or the answer.
  for (const name of ["hint1_ar", "hint1_en", "hint2_ar", "hint2_en"]) {
    if (!columns("problems").includes(name)) {
      db.exec(`ALTER TABLE problems ADD COLUMN ${name} TEXT NOT NULL DEFAULT ''`);
    }
  }
  // Hints are data, not structure: they are written by slug on every boot, so a
  // new hint lands without a content rebuild and no problem id ever moves.
  try {
    const update = db.prepare(
      "UPDATE problems SET hint1_ar = ?, hint2_ar = ?, hint1_en = ?, hint2_en = ? WHERE slug = ?",
    );
    for (const [slug, hint] of Object.entries(hints as Record<string, { a1?: string; a2?: string; e1?: string; e2?: string }>)) {
      update.run(hint.a1 ?? "", hint.a2 ?? "", hint.e1 ?? "", hint.e2 ?? "", slug);
    }
  } catch {
    /* a missing hint must never stop the platform from starting */
  }
}

function syncContent(db: Database.Database) {
  const row = db.prepare("SELECT value FROM meta WHERE key = 'content_version'").get() as
    | { value: string }
    | undefined;
  if (row?.value === CONTENT_VERSION) return;
  db.pragma("foreign_keys = OFF");
  const rebuild = db.transaction(() => {
    db.exec(
      "DELETE FROM quiz_questions; DELETE FROM quizzes; DELETE FROM materials; DELETE FROM boxes; " +
        "DELETE FROM tests; DELETE FROM problems;",
    );
    // The counters are reset first, so the same content gets the same ids it had
    // the first time it was seeded. Saved progress points at those ids: a lesson
    // a student finished, a quiz they answered and a problem they solved must
    // still be theirs after a content rebuild, not rows pointing at lessons that
    // moved to new numbers.
    db.exec(
      "DELETE FROM sqlite_sequence WHERE name IN ('boxes','materials','quizzes','quiz_questions','problems','tests')",
    );
    seedContent(db);
    db.prepare(
      "INSERT INTO meta (key, value) VALUES ('content_version', ?) " +
        "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run(CONTENT_VERSION);
  });
  rebuild();
  db.pragma("foreign_keys = ON");
}

function seedContent(db: Database.Database) {
  const expectedBySlug = generatedTests as Record<string, string[]>;
  const insertProblem = db.prepare(`
    INSERT INTO problems (slug, title_ar, title_en, difficulty, topics, statement_md, statement_en,
      constraints_ar, constraints_en, editorial_ar, editorial_en,
      time_limit_ms, memory_limit_mb, starter_py, starter_cpp, reference_py, reference_cpp,
      hint1_ar, hint1_en, hint2_ar, hint2_en, position)
    VALUES (@slug, @title_ar, @title_en, @difficulty, @topics, @statement_md, @statement_en,
      @constraints_ar, @constraints_en, @editorial_ar, @editorial_en,
      @time_limit_ms, @memory_limit_mb, @starter_py, @starter_cpp, @reference_py, @reference_cpp,
      @hint1_ar, @hint1_en, @hint2_ar, @hint2_en, @position)
  `);
  const insertTest = db.prepare(
    "INSERT INTO tests (problem_id, idx, input, expected, visible) VALUES (?, ?, ?, ?, ?)",
  );
  interface LegacyProblem {
    slug: string;
    titleAr: string;
    titleEn: string;
    difficulty: string;
    topics: string[];
    statementMd: string;
    statementEn: string;
    constraintsAr: string;
    constraintsEn: string;
    editorialAr: string;
    editorialEn: string;
    timeLimitMs: number;
    memoryLimitMb: number;
    starterPy: string;
    starterCpp: string;
    tests: { input: string; expected: string; visible?: boolean }[];
  }

  // The hand-written set wins any slug collision: it is the only one with hidden tests.
  const handwrittenSlugs = new Set(PROBLEMS.map((p) => p.slug));

  const seedAll = db.transaction(() => {
    // 1. The migrated bank: the platform's own content, imported as data.
    let position = 0;
    for (const legacy of legacyBank as LegacyProblem[]) {
      if (handwrittenSlugs.has(legacy.slug)) continue;
      const info = insertProblem.run({
        slug: legacy.slug,
        title_ar: legacy.titleAr,
        title_en: legacy.titleEn || legacy.slug,
        difficulty: legacy.difficulty,
        topics: JSON.stringify(legacy.topics ?? []),
        statement_md: legacy.statementMd,
        statement_en: legacy.statementEn ?? "",
        constraints_ar: legacy.constraintsAr ?? "",
        constraints_en: legacy.constraintsEn ?? "",
        editorial_ar: legacy.editorialAr ?? "",
        editorial_en: legacy.editorialEn ?? "",
        time_limit_ms: legacy.timeLimitMs ?? 2000,
        memory_limit_mb: legacy.memoryLimitMb ?? 256,
        starter_py: legacy.starterPy ?? "",
        starter_cpp: legacy.starterCpp ?? "",
        reference_py: "",
        reference_cpp: "",
        hint1_ar: (hints as Record<string, { a1?: string }>)[legacy.slug]?.a1 ?? "",
        hint1_en: (hints as Record<string, { e1?: string }>)[legacy.slug]?.e1 ?? "",
        hint2_ar: (hints as Record<string, { a2?: string }>)[legacy.slug]?.a2 ?? "",
        hint2_en: (hints as Record<string, { e2?: string }>)[legacy.slug]?.e2 ?? "",
        position: position++,
      });
      const legacyId = Number(info.lastInsertRowid);
      (legacy.tests ?? []).forEach((test, idx) => {
        insertTest.run(legacyId, idx, test.input, test.expected, test.visible === false ? 0 : 1);
      });
    }

    // 2. The hand-written set: fewer problems, but every one carries hidden tests.
    PROBLEMS.forEach((p, i) => {
      const info = insertProblem.run({
        slug: p.slug,
        title_ar: p.titleAr,
        title_en: p.titleEn,
        difficulty: p.difficulty,
        topics: JSON.stringify(p.topics),
        statement_md: p.statementMd,
        statement_en: "",
        constraints_ar: p.constraintsAr,
        constraints_en: "",
        editorial_ar: "",
        editorial_en: "",
        time_limit_ms: p.timeLimitMs ?? 2000,
        memory_limit_mb: p.memoryLimitMb ?? 256,
        starter_py: p.starterPy,
        starter_cpp: p.starterCpp,
        reference_py: p.referencePy,
        reference_cpp: p.referenceCpp,
        hint1_ar: (hints as Record<string, { a1?: string }>)[p.slug]?.a1 ?? "",
        hint1_en: (hints as Record<string, { e1?: string }>)[p.slug]?.e1 ?? "",
        hint2_ar: (hints as Record<string, { a2?: string }>)[p.slug]?.a2 ?? "",
        hint2_en: (hints as Record<string, { e2?: string }>)[p.slug]?.e2 ?? "",
        position: position + i,
      });
      const problemId = Number(info.lastInsertRowid);
      const expected = expectedBySlug[p.slug];
      if (!expected || expected.length !== p.tests.length) {
        throw new Error(`missing frozen expected outputs for ${p.slug}`);
      }
      p.tests.forEach((input, idx) => {
        insertTest.run(problemId, idx, input, expected[idx], idx < (p.visibleTests ?? 1) ? 1 : 0);
      });
    });
  });
  seedCurriculum(db);
  seedAll();
}

interface LegacyQuizQuestion {
  idx: number;
  type: string;
  prompt: string;
  options: unknown;
  correct: unknown;
  acceptable: unknown;
  explanation: string;
}

interface LegacyQuiz {
  slug: string;
  titleAr: string;
  passPct: number;
  timeLimitMin: number | null;
  questions: LegacyQuizQuestion[];
}

interface LegacyBox {
  slug: string;
  titleAr: string;
  subtitleAr: string;
  descriptionAr: string;
  color: string;
  icon: string;
  materials: {
    kind: string;
    titleAr: string;
    position: number;
    problemSlug: string | null;
    bodyMd: string;
    quiz?: LegacyQuiz | null;
  }[];
}

function seedCurriculum(db: Database.Database) {
  const existing = db.prepare("SELECT COUNT(*) AS n FROM boxes").get() as { n: number };
  if (existing.n > 0) return;
  const insertBox = db.prepare(
    "INSERT INTO boxes (slug, title_ar, subtitle_ar, description_ar, color, icon, position) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  const insertMaterial = db.prepare(
    "INSERT INTO materials (box_id, kind, title_ar, body_md, problem_slug, position) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const insertQuiz = db.prepare(
    "INSERT INTO quizzes (material_id, slug, title_ar, pass_pct, time_limit_min) VALUES (?, ?, ?, ?, ?)",
  );
  const insertQuestion = db.prepare(
    "INSERT INTO quiz_questions (quiz_id, idx, type, prompt, options, correct, acceptable, explanation) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  );
  const run = db.transaction(() => {
    (legacyCurriculum as LegacyBox[]).forEach((box, index) => {
      const info = insertBox.run(box.slug, box.titleAr, box.subtitleAr, box.descriptionAr, box.color, box.icon, index);
      const boxId = Number(info.lastInsertRowid);
      box.materials.forEach((material, position) => {
        const info = insertMaterial.run(
          boxId,
          material.kind,
          material.titleAr,
          material.bodyMd,
          material.problemSlug,
          position,
        );
        if (!material.quiz) return;
        const materialId = Number(info.lastInsertRowid);
        const quiz = material.quiz;
        const quizInfo = insertQuiz.run(
          materialId,
          quiz.slug,
          quiz.titleAr,
          quiz.passPct ?? 60,
          quiz.timeLimitMin ?? null,
        );
        const quizId = Number(quizInfo.lastInsertRowid);
        (quiz.questions ?? []).forEach((question, index) => {
          insertQuestion.run(
            quizId,
            question.idx ?? index,
            question.type ?? "mcq",
            question.prompt ?? "",
            JSON.stringify(question.options ?? []),
            question.correct === null || question.correct === undefined ? null : JSON.stringify(question.correct),
            JSON.stringify(question.acceptable ?? []),
            question.explanation ?? "",
          );
        });
      });
    });
  });
  run();
}

export function getDb(): Database.Database {
  if (!globalThis.__jcDb) globalThis.__jcDb = open();
  return globalThis.__jcDb;
}

export interface ProblemSummary {
  id: number;
  slug: string;
  title_ar: string;
  title_en: string;
  difficulty: Difficulty;
  topics: string[];
  position: number;
  test_count: number;
}

const summarySelect = `
  SELECT p.id, p.slug, p.title_ar, p.title_en, p.difficulty, p.topics, p.position,
         (SELECT COUNT(*) FROM tests t WHERE t.problem_id = p.id) AS test_count
  FROM problems p
`;

export function listProblems(opts: { q?: string; difficulty?: string; topic?: string } = {}): ProblemSummary[] {
  const where: string[] = [];
  const params: Record<string, string> = {};
  // The text search itself runs in JavaScript below: the bank is small, and a
  // search has to understand Arabic spellings and topic names, which LIKE cannot.
  if (opts.difficulty && ["easy", "medium", "hard"].includes(opts.difficulty)) {
    where.push("p.difficulty = @difficulty");
    params.difficulty = opts.difficulty;
  }
  if (opts.topic) {
    // A topic the bank spells two ways matches under either spelling.
    const slugs = topicSlugs(opts.topic);
    const clauses = slugs.map((slug, index) => {
      params[`topic${index}`] = `%"${slug}"%`;
      return `p.topics LIKE @topic${index}`;
    });
    where.push(`(${clauses.join(" OR ")})`);
  }
  const sql = `${summarySelect} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY p.position ASC`;
  const rows = getDb().prepare(sql).all(params) as (Omit<ProblemSummary, "topics"> & { topics: string })[];
  const list = rows.map((r) => ({ ...r, topics: JSON.parse(r.topics) as string[] }));
  const q = opts.q?.trim();
  if (!q) return list;
  const everyTopic = [...new Set(list.flatMap((row) => row.topics))];
  const topics = matchingTopics(q, everyTopic);
  const asNumber = Number(q.replace(/^#/, ""));
  return list.filter((row) => {
    // "#12" or "12" finds the twelfth problem on the page.
    if (Number.isFinite(asNumber) && asNumber > 0 && row.position + 1 === asNumber) return true;
    if (textMatches(q, [row.title_ar, row.title_en, row.slug])) return true;
    return row.topics.some((topic) => topics.includes(topic) || textMatches(q, [topic, ...(TOPIC_ALIASES[topic] ?? [])]));
  });
}

export function allTopics(): { topic: string; count: number }[] {
  const rows = getDb().prepare("SELECT topics FROM problems").all() as { topics: string }[];
  const counter = new Map<string, number>();
  for (const row of rows) {
    const seen = new Set<string>();
    for (const raw of JSON.parse(row.topics) as string[]) {
      const topic = canonicalTopic(raw);
      // "No topic" is not something a reader can pick, and one problem counts
      // once per topic even when the bank spells that topic two ways.
      if (!topic || topic === "general" || seen.has(topic)) continue;
      seen.add(topic);
      counter.set(topic, (counter.get(topic) ?? 0) + 1);
    }
  }
  return [...counter.entries()].map(([topic, count]) => ({ topic, count })).sort((a, b) => b.count - a.count);
}

export function difficultyCounts(): Record<string, number> {
  const rows = getDb().prepare("SELECT difficulty, COUNT(*) AS n FROM problems GROUP BY difficulty").all() as {
    difficulty: string;
    n: number;
  }[];
  const out: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
  for (const r of rows) out[r.difficulty] = r.n;
  return out;
}

export function getProblem(slug: string): ProblemRow | null {
  const row = getDb().prepare("SELECT * FROM problems WHERE slug = ?").get(slug) as
    | (Omit<ProblemRow, "topics"> & { topics: string })
    | undefined;
  if (!row) return null;
  return { ...row, topics: JSON.parse(row.topics) as string[] };
}

export function getTests(problemId: number): { idx: number; input: string; expected: string; visible: number }[] {
  return getDb()
    .prepare("SELECT idx, input, expected, visible FROM tests WHERE problem_id = ? ORDER BY idx ASC")
    .all(problemId) as { idx: number; input: string; expected: string; visible: number }[];
}

/**
 * Counts that everybody sees the same answer to do not need to be recomputed on
 * every visit. A short window keeps the numbers honest (a new attempt shows up
 * within half a minute) and takes the full-table counts off the hot path.
 */
const MEMO_MS = 30_000;
const memoStore = new Map<string, { at: number; value: unknown }>();
function memo<T>(key: string, compute: () => T): T {
  const hit = memoStore.get(key);
  const now = Date.now();
  if (hit && now - hit.at < MEMO_MS) return hit.value as T;
  const value = compute();
  memoStore.set(key, { at: now, value });
  return value;
}

export function platformStats() {
  return memo("platformStats", () => {
    const db = getDb();
    const problems = (db.prepare("SELECT COUNT(*) AS n FROM problems").get() as { n: number }).n;
    const tests = (db.prepare("SELECT COUNT(*) AS n FROM tests").get() as { n: number }).n;
    const submissions = (db.prepare("SELECT COUNT(*) AS n FROM submissions").get() as { n: number }).n;
    const accepted = (db.prepare("SELECT COUNT(*) AS n FROM submissions WHERE verdict = 'AC'").get() as { n: number }).n;
    return { problems, tests, submissions, accepted };
  });
}


export interface BoxSummary {
  id: number;
  slug: string;
  title_ar: string;
  subtitle_ar: string;
  description_ar: string;
  color: string;
  icon: string;
  material_count: number;
}

export function listBoxes(): BoxSummary[] {
  return getDb()
    .prepare(
      `SELECT b.*, (SELECT COUNT(*) FROM materials m WHERE m.box_id = b.id) AS material_count
       FROM boxes b ORDER BY b.position ASC`,
    )
    .all() as BoxSummary[];
}

export function getBox(slug: string): BoxSummary | null {
  const row = getDb()
    .prepare(
      `SELECT b.*, (SELECT COUNT(*) FROM materials m WHERE m.box_id = b.id) AS material_count
       FROM boxes b WHERE b.slug = ?`,
    )
    .get(slug) as BoxSummary | undefined;
  return row ?? null;
}

export interface MaterialRow {
  id: number;
  box_id: number;
  kind: string;
  title_ar: string;
  body_md: string;
  problem_slug: string | null;
  position: number;
  upload_id?: number | null;
}

export function listMaterials(boxId: number): MaterialRow[] {
  return getDb()
    .prepare("SELECT * FROM materials WHERE box_id = ? ORDER BY position ASC")
    .all(boxId) as MaterialRow[];
}

export function getMaterial(id: number): (MaterialRow & { box_slug: string; box_title: string }) | null {
  const row = getDb()
    .prepare(
      `SELECT m.*, b.slug AS box_slug, b.title_ar AS box_title
       FROM materials m JOIN boxes b ON b.id = m.box_id WHERE m.id = ?`,
    )
    .get(id) as (MaterialRow & { box_slug: string; box_title: string }) | undefined;
  return row ?? null;
}

export interface QuizQuestionPublic {
  idx: number;
  type: string;
  prompt: string;
  options: string[];
}

export interface QuizForMaterial {
  id: number;
  slug: string;
  title_ar: string;
  pass_pct: number;
  questions: QuizQuestionPublic[];
}

/** The quiz attached to a material, with the answer key left on the server. */
export function getQuizForMaterial(materialId: number): QuizForMaterial | null {
  const db = getDb();
  const quiz = db
    .prepare("SELECT id, slug, title_ar, pass_pct FROM quizzes WHERE material_id = ?")
    .get(materialId) as { id: number; slug: string; title_ar: string; pass_pct: number } | undefined;
  if (!quiz) return null;
  const rows = db
    .prepare("SELECT idx, type, prompt, options FROM quiz_questions WHERE quiz_id = ? ORDER BY idx ASC")
    .all(quiz.id) as { idx: number; type: string; prompt: string; options: string }[];
  return {
    ...quiz,
    questions: rows.map((row) => ({
      idx: row.idx,
      type: row.type,
      prompt: row.prompt,
      options: JSON.parse(row.options) as string[],
    })),
  };
}

export interface QuizQuestionResult {
  idx: number;
  correct: boolean;
  given: number | string | null;
  expected: number | string | null;
  explanation: string;
}

export interface QuizGrade {
  correct: number;
  total: number;
  score: number;
  passPct: number;
  passed: boolean;
  results: QuizQuestionResult[];
}

/** Grades a set of answers against the stored key. Answers are option indexes, or text for short answers. */
export function gradeQuiz(materialId: number, answers: Record<string, number | string>): QuizGrade | null {
  const db = getDb();
  const quiz = db.prepare("SELECT id, pass_pct FROM quizzes WHERE material_id = ?").get(materialId) as
    | { id: number; pass_pct: number }
    | undefined;
  if (!quiz) return null;
  const rows = db
    .prepare("SELECT idx, type, correct, acceptable, explanation FROM quiz_questions WHERE quiz_id = ? ORDER BY idx ASC")
    .all(quiz.id) as { idx: number; type: string; correct: string | null; acceptable: string; explanation: string }[];
  const parse = (value: string | null, fallback: unknown) => {
    if (value === null || value === "") return fallback;
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return fallback;
    }
  };
  // Short answers are typed, so they are matched loosely: case, spacing and the
  // backticks a student copies out of the lesson should not decide the mark.
  const loose = (value: string) => value.trim().toLowerCase().replace(/^`+|`+$/g, "").replace(/\s+/g, " ");
  let correctCount = 0;
  const results = rows.map((row) => {
    const raw = answers[String(row.idx)];
    if (row.type === "short_answer") {
      const accepted = (parse(row.acceptable, []) as unknown[]).filter((item): item is string => typeof item === "string");
      const given = typeof raw === "string" ? raw : null;
      const right = given !== null && accepted.some((candidate) => loose(candidate) === loose(given));
      if (right) correctCount += 1;
      return {
        idx: row.idx,
        correct: right,
        given,
        expected: accepted[0] ?? null,
        explanation: row.explanation,
      };
    }
    const parsed = parse(row.correct, null);
    const expected = typeof parsed === "number" ? parsed : null;
    const given = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
    const right = expected !== null && given === expected;
    if (right) correctCount += 1;
    return { idx: row.idx, correct: right, given, expected, explanation: row.explanation };
  });
  const total = results.length;
  const score = total === 0 ? 0 : Math.round((correctCount / total) * 100);
  return {
    correct: correctCount,
    total,
    score,
    passPct: quiz.pass_pct,
    passed: score >= quiz.pass_pct,
    results,
  };
}

export interface QuizListing {
  box_slug: string;
  box_title: string;
  material_id: number;
  slug: string;
  title_ar: string;
  pass_pct: number;
  question_count: number;
}

/** Every quiz in the curriculum, grouped by the box it belongs to. */
export function listQuizzes(): QuizListing[] {
  return getDb()
    .prepare(
      `SELECT b.slug AS box_slug, b.title_ar AS box_title, m.id AS material_id, q.slug, q.title_ar, q.pass_pct,
              (SELECT COUNT(*) FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS question_count
       FROM quizzes q
       JOIN materials m ON m.id = q.material_id
       JOIN boxes b ON b.id = m.box_id
       ORDER BY b.position ASC, m.position ASC, q.id ASC`,
    )
    .all() as QuizListing[];
}

export interface WeaknessTopic {
  topic: string;
  attempts: number;
  failures: number;
  verdicts: { verdict: string; count: number }[];
  worst: string;
  lastAt: number;
  lastProblem: { slug: string; title_ar: string } | null;
}

/**
 * Groups a visitor's own submissions by problem topic and verdict. A problem
 * carries several topics, so one failed submission counts once for each topic
 * it touches: that is what makes the map useful for choosing what to practise.
 */
export function weaknessByTopic(owner: string): WeaknessTopic[] {
  if (!owner) return [];
  const rows = getDb()
    .prepare(
      `SELECT p.slug, p.title_ar, p.topics, s.verdict, s.created_at
       FROM submissions s JOIN problems p ON p.id = s.problem_id
       WHERE s.owner = ? AND s.finished_at IS NOT NULL
       ORDER BY s.created_at DESC`,
    )
    .all(owner) as { slug: string; title_ar: string; topics: string; verdict: string; created_at: number }[];

  const byTopic = new Map<string, WeaknessTopic>();
  for (const row of rows) {
    let topics: string[] = [];
    try {
      const parsed = JSON.parse(row.topics) as unknown;
      if (Array.isArray(parsed)) topics = parsed.filter((item): item is string => typeof item === "string");
    } catch {
      topics = [];
    }
    if (topics.length === 0) topics = ["general"];
    for (const topic of topics) {
      let entry = byTopic.get(topic);
      if (!entry) {
        entry = { topic, attempts: 0, failures: 0, verdicts: [], worst: "", lastAt: 0, lastProblem: null };
        byTopic.set(topic, entry);
      }
      entry.attempts += 1;
      if (row.verdict !== "AC") {
        entry.failures += 1;
        const bucket = entry.verdicts.find((item) => item.verdict === row.verdict);
        if (bucket) bucket.count += 1;
        else entry.verdicts.push({ verdict: row.verdict, count: 1 });
      }
      if (row.created_at > entry.lastAt) {
        entry.lastAt = row.created_at;
        entry.lastProblem = { slug: row.slug, title_ar: row.title_ar };
      }
    }
  }

  return [...byTopic.values()]
    .filter((entry) => entry.failures > 0)
    .map((entry) => {
      entry.verdicts.sort((a, b) => b.count - a.count);
      entry.worst = entry.verdicts[0]?.verdict ?? "";
      return entry;
    })
    .sort((a, b) => b.failures - a.failures || b.lastAt - a.lastAt);
}

/* ------------------------------ ratings ------------------------------ */

const RATING_START = 1200;
const RATING_FLOOR = 900;
const RATING_GAIN: Record<string, number> = { easy: 8, medium: 14, hard: 22 };

export interface RatingChange {
  rating: number;
  delta: number;
  peak: number;
  solved: number;
}

/**
 * Moves a visitor's rating on a judged submission. A first accepted solve of a
 * problem earns its full weight by difficulty, a repeat solve earns one point,
 * and a rejected attempt costs a small amount so the number still reflects work
 * that is not landing. Nothing here can move a rating below the floor.
 */
export function applyRating(input: {
  owner: string;
  submissionId: string;
  problemId: number;
  slug: string;
  verdict: string;
  difficulty: string;
}): RatingChange {
  const db = getDb();
  const row = db.prepare("SELECT rating, peak, solved, attempts FROM ratings WHERE owner = ?").get(input.owner) as
    | { rating: number; peak: number; solved: number; attempts: number }
    | undefined;
  const current = row?.rating ?? RATING_START;
  const peak = row?.peak ?? RATING_START;
  const solvedBefore = row?.solved ?? 0;
  const attemptsBefore = row?.attempts ?? 0;

  let delta: number;
  let solved = solvedBefore;
  if (input.verdict === "AC") {
    const previous = db
      .prepare(
        `SELECT COUNT(*) AS n FROM submissions
         WHERE owner = ? AND problem_id = ? AND verdict = 'AC' AND id != ?`,
      )
      .get(input.owner, input.problemId, input.submissionId) as { n: number };
    delta = previous.n > 0 ? 1 : (RATING_GAIN[input.difficulty] ?? 10);
    if (previous.n === 0) solved += 1;
  } else {
    delta = -3;
  }

  const next = Math.max(RATING_FLOOR, current + delta);
  const effective = next - current;
  const nextPeak = Math.max(peak, next);
  const now = Math.floor(Date.now() / 1000);

  db.prepare(
    `INSERT INTO ratings (owner, rating, peak, solved, attempts, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(owner) DO UPDATE SET rating = excluded.rating, peak = excluded.peak,
       solved = excluded.solved, attempts = excluded.attempts, updated_at = excluded.updated_at`,
  ).run(input.owner, next, nextPeak, solved, attemptsBefore + 1, now);
  db.prepare(
    `INSERT INTO rating_history (guest_id, owner, rating, delta, problem_slug, verdict, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(input.owner.startsWith("g:") ? input.owner.slice(2) : "", input.owner, next, effective, input.slug, input.verdict, now);

  return { rating: next, delta: effective, peak: nextPeak, solved };
}

export interface RatingRow {
  owner: string;
  rating: number;
  peak: number;
  solved: number;
  attempts: number;
  updated_at: number;
}

export function topRatings(limit = 25): RatingRow[] {
  return memo(`topRatings:${limit}`, () => getDb()
    .prepare(
      // The owner's own account is not part of any public ranking: it stays in
      // the database, it just never appears on a board.
      // A board names accounts only: the owner's own account and the rows a
      // first visit creates are both kept out of it.
      `SELECT owner, rating, peak, solved, attempts, updated_at FROM ratings r
       WHERE r.owner LIKE 'u:%'
         AND NOT EXISTS (SELECT 1 FROM users u WHERE r.owner = 'u:' || u.id AND u.role IN ('owner', 'guest'))
       ORDER BY rating DESC, solved DESC, updated_at ASC LIMIT ?`,
    )
    .all(limit) as RatingRow[]);
}

export function ratingFor(owner: string): RatingRow | null {
  if (!owner) return null;
  const row = getDb()
    .prepare("SELECT owner, rating, peak, solved, attempts, updated_at FROM ratings WHERE owner = ?")
    .get(owner) as RatingRow | undefined;
  return row ?? null;
}

/**
 * The name a leaderboard row is shown under. An account shows its display name,
 * a visitor the name they typed on the welcome box, and anything else a short
 * readable label so no raw id ever reaches the page.
 */
export function ownerLabel(owner: string): string {
  const db = getDb();
  if (owner.startsWith("u:")) {
    const id = Number(owner.slice(2));
    const row = db.prepare("SELECT display_name, email FROM users WHERE id = ?").get(id) as
      | { display_name: string; email: string }
      | undefined;
    if (row) return (row.display_name || row.email || "").trim() || `متدرب ${String(id).slice(-4)}`;
    return `متدرب ${String(id).slice(-4)}`;
  }
  const guestId = owner.slice(2);
  if (!guestId) return "زائر";
  const named = db.prepare("SELECT name FROM guest_names WHERE guest_id = ?").get(guestId) as { name: string } | undefined;
  if (named?.name) return named.name;
  // A visitor who never typed a name still reads as a person: a steady four
  // digit number from their own id, not the raw id fragment the panel used to
  // print (which looked like test data on the leaderboard).
  let hash = 0;
  for (let index = 0; index < guestId.length; index += 1) {
    hash = (hash * 31 + guestId.charCodeAt(index)) % 9000;
  }
  return `متدرب ${1000 + hash}`;
}

/* ------------------------------ contests ------------------------------ */

export interface ContestRow {
  id: number;
  slug: string;
  title_ar: string;
  description_ar: string;
  starts_at: number;
  ends_at: number;
  problem_count: number;
}

export type ContestState = "upcoming" | "running" | "ended";

export function contestState(contest: { starts_at: number; ends_at: number }): ContestState {
  const now = Math.floor(Date.now() / 1000);
  if (now < contest.starts_at) return "upcoming";
  if (now > contest.ends_at) return "ended";
  return "running";
}

export function listContests(): ContestRow[] {
  return getDb()
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM contest_problems cp WHERE cp.contest_id = c.id) AS problem_count
       FROM contests c ORDER BY c.starts_at DESC`,
    )
    .all() as ContestRow[];
}

export function getContest(slug: string): ContestRow | null {
  const row = getDb()
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM contest_problems cp WHERE cp.contest_id = c.id) AS problem_count
       FROM contests c WHERE c.slug = ?`,
    )
    .get(slug) as ContestRow | undefined;
  return row ?? null;
}

export function contestProblems(
  contestId: number,
): { slug: string; title_ar: string; difficulty: string; points: number }[] {
  return getDb()
    .prepare(
      `SELECT p.slug, p.title_ar, p.difficulty, cp.points
       FROM contest_problems cp JOIN problems p ON p.slug = cp.problem_slug
       WHERE cp.contest_id = ? ORDER BY cp.position ASC, p.slug ASC`,
    )
    .all(contestId) as { slug: string; title_ar: string; difficulty: string; points: number }[];
}

export interface StandingRow {
  guest_id: string;
  name: string;
  rating: number;
  solved: number;
  points: number;
  penalty: number;
  lastAcceptedAt: number;
}

/** Joining is explicit: it records the visitor as a participant of the contest. */
export function joinContest(contestId: number, owner: string): void {
  if (!owner) return;
  const db = getDb();
  const guestId = owner.startsWith("g:") ? owner.slice(2) : owner;
  db.prepare("INSERT OR IGNORE INTO contest_participants (contest_id, guest_id, owner, joined_at) VALUES (?, ?, ?, ?)").run(
    contestId,
    guestId,
    owner,
    Date.now(),
  );
  db.prepare("UPDATE contest_participants SET owner = ? WHERE contest_id = ? AND guest_id = ?").run(owner, contestId, guestId);
}

export function isContestParticipant(contestId: number, owner: string): boolean {
  if (!owner) return false;
  return Boolean(
    getDb()
      .prepare("SELECT 1 AS yes FROM contest_participants WHERE contest_id = ? AND owner = ?")
      .get(contestId, owner),
  );
}

export function contestParticipantCount(contestId: number): number {
  return (
    getDb()
      .prepare(
        `SELECT COUNT(*) AS n FROM (
           SELECT owner AS guest_id FROM contest_participants WHERE contest_id = ?
           UNION
           SELECT s.owner AS guest_id FROM submissions s
             JOIN problems p ON p.id = s.problem_id
             JOIN contest_problems cp ON cp.problem_slug = p.slug
             JOIN contests c ON c.id = cp.contest_id
           WHERE cp.contest_id = ? AND s.created_at >= c.starts_at * 1000 AND s.created_at <= c.ends_at * 1000
         )`,
      )
      .get(contestId, contestId) as { n: number }
  ).n;
}

/** Which contest problems this student has already solved inside the window. */
export function contestSolvedSlugs(contest: ContestRow, owner: string): string[] {
  if (!owner) return [];
  const rows = getDb()
    .prepare(
      `SELECT DISTINCT p.slug FROM submissions s
       JOIN problems p ON p.id = s.problem_id
       JOIN contest_problems cp ON cp.problem_slug = p.slug
       WHERE cp.contest_id = ? AND s.owner = ? AND s.verdict = 'AC'
         AND s.created_at >= ? AND s.created_at <= ?`,
    )
    .all(contest.id, owner, contest.starts_at * 1000, contest.ends_at * 1000) as { slug: string }[];
  return rows.map((row) => row.slug);
}

/**
 * ICPC standings: solved problems first, then the lowest penalty. A solve costs
 * the minutes from the start to its first accepted submission, plus twenty
 * minutes for each rejected attempt on that problem before it was solved.
 */
export function contestStandings(contest: ContestRow): StandingRow[] {
  const rows = getDb()
    .prepare(
      `SELECT s.owner AS guest_id, s.verdict, s.created_at, s.problem_id
       FROM submissions s
       WHERE s.finished_at IS NOT NULL AND s.created_at >= ? AND s.created_at <= ?
         AND s.problem_id IN (SELECT p.id FROM problems p JOIN contest_problems cp ON cp.problem_slug = p.slug
                              WHERE cp.contest_id = ?)
       ORDER BY s.created_at ASC`,
    )
    .all(contest.starts_at * 1000, contest.ends_at * 1000, contest.id) as {
    guest_id: string;
    verdict: string;
    created_at: number;
    problem_id: number;
  }[];

  const pointsByProblem = new Map<number, number>();
  for (const row of getDb()
    .prepare(
      `SELECT p.id AS id, cp.points AS points FROM contest_problems cp
       JOIN problems p ON p.slug = cp.problem_slug WHERE cp.contest_id = ?`,
    )
    .all(contest.id) as { id: number; points: number }[]) {
    pointsByProblem.set(row.id, row.points);
  }

  const byGuest = new Map<
    string,
    { solved: Set<number>; points: number; penalty: number; wrong: Map<number, number>; last: number }
  >();
  for (const row of rows) {
    let entry = byGuest.get(row.guest_id);
    if (!entry) {
      entry = { solved: new Set<number>(), points: 0, penalty: 0, wrong: new Map<number, number>(), last: 0 };
      byGuest.set(row.guest_id, entry);
    }
    if (entry.solved.has(row.problem_id)) continue;
    if (row.verdict === "AC") {
      entry.solved.add(row.problem_id);
      entry.points += pointsByProblem.get(row.problem_id) ?? 100;
      const minutes = Math.max(0, Math.round((row.created_at - contest.starts_at * 1000) / 60_000));
      entry.penalty += minutes + 20 * (entry.wrong.get(row.problem_id) ?? 0);
      entry.last = row.created_at;
    } else {
      entry.wrong.set(row.problem_id, (entry.wrong.get(row.problem_id) ?? 0) + 1);
    }
  }

  const ratingFor = getDb().prepare("SELECT rating FROM ratings WHERE owner = ?");
  return [...byGuest.entries()]
    .map(([guest_id, entry]) => ({
      guest_id,
      name: ownerLabel(guest_id),
      rating: (ratingFor.get(guest_id) as { rating: number } | undefined)?.rating ?? 1200,
      solved: entry.solved.size,
      points: entry.points,
      penalty: entry.penalty,
      lastAcceptedAt: entry.last,
    }))
    .filter((row) => row.solved > 0)
    .sort((a, b) => b.points - a.points || b.solved - a.solved || a.penalty - b.penalty);
}

export interface UploadRow {
  id: number;
  filename: string;
  mime_type: string;
  byte_size: number;
  created_at: number;
}

export function saveUpload(input: {
  filename: string;
  mimeType: string;
  bytes: Buffer;
  uploadedBy: string;
}): UploadRow {
  const db = getDb();
  const info = db
    .prepare(
      "INSERT INTO uploads (filename, mime_type, byte_size, content, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(
      input.filename.slice(0, 200),
      input.mimeType || "application/octet-stream",
      input.bytes.length,
      input.bytes,
      input.uploadedBy,
      Date.now(),
    );
  return {
    id: Number(info.lastInsertRowid),
    filename: input.filename.slice(0, 200),
    mime_type: input.mimeType || "application/octet-stream",
    byte_size: input.bytes.length,
    created_at: Date.now(),
  };
}

export function getUpload(id: number): (UploadRow & { content: Buffer }) | null {
  const row = getDb()
    .prepare("SELECT id, filename, mime_type, byte_size, created_at, content FROM uploads WHERE id = ?")
    .get(id) as (UploadRow & { content: Buffer }) | undefined;
  return row ?? null;
}

export function listUploads(limit = 100): UploadRow[] {
  return getDb()
    .prepare("SELECT id, filename, mime_type, byte_size, created_at FROM uploads ORDER BY id DESC LIMIT ?")
    .all(limit) as UploadRow[];
}

export interface MistakeRow {
  id: number;
  submission_id: string;
  problem_id: number;
  verdict: string;
  category: string;
  diagnosis: string;
  source: string;
  created_at: number;
}

export function recordMistake(input: {
  submissionId: string;
  owner: string;
  problemId: number;
  verdict: string;
  category: string;
  diagnosis: string;
  source: string;
}): void {
  getDb()
    .prepare(
      `INSERT INTO mistakes (submission_id, guest_id, owner, problem_id, verdict, category, diagnosis, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.submissionId,
      input.owner.startsWith("g:") ? input.owner.slice(2) : "",
      input.owner,
      input.problemId,
      input.verdict,
      input.category,
      input.diagnosis,
      input.source,
      Date.now(),
    );
}

/**
 * The student's own explanation of a failed attempt, classified by the model.
 * The row written at judge time is updated rather than duplicated, so one
 * attempt stays one mistake on the map.
 */
export function saveReflection(input: {
  submissionId: string;
  owner: string;
  problemId: number;
  verdict: string;
  category: string;
  diagnosis: string;
  source: string;
  studentNote: string;
}): void {
  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM mistakes WHERE submission_id = ? AND owner = ?")
    .get(input.submissionId, input.owner) as { id: number } | undefined;
  if (existing) {
    db.prepare(
      `UPDATE mistakes SET category = ?, diagnosis = ?, source = ?, student_note = ?, reflected_at = ?
       WHERE id = ?`,
    ).run(input.category, input.diagnosis, input.source, input.studentNote, Date.now(), existing.id);
    return;
  }
  db.prepare(
    `INSERT INTO mistakes (submission_id, guest_id, owner, problem_id, verdict, category, diagnosis, source, created_at, student_note, reflected_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    input.submissionId,
    input.owner.startsWith("g:") ? input.owner.slice(2) : "",
    input.owner,
    input.problemId,
    input.verdict,
    input.category,
    input.diagnosis,
    input.source,
    Date.now(),
    input.studentNote,
    Date.now(),
  );
}

/** The attempt a reflection belongs to, scoped to the student who made it. */
export function submissionForOwner(submissionId: string, owner: string) {
  if (!owner || !submissionId) return null;
  return getDb()
    .prepare("SELECT id, owner, problem_id, verdict FROM submissions WHERE id = ? AND owner = ?")
    .get(submissionId, owner) as { id: string; owner: string; problem_id: number; verdict: string } | undefined;
}

export interface CategoryRow {
  category: string;
  mistakes: number;
  problems: number;
  reflected: number;
  lastAt: number;
  notes: { slug: string; title_ar: string; note: string; at: number }[];
}

/**
 * The weakness map's primary grouping: what kind of mistake the student keeps
 * making, counted from the classified mistakes rather than from problem topics.
 */
export function weaknessByCategory(owner: string): CategoryRow[] {
  if (!owner) return [];
  const rows = getDb()
    .prepare(
      `SELECT m.category, m.student_note, m.reflected_at, m.created_at, p.slug, p.title_ar
       FROM mistakes m JOIN problems p ON p.id = m.problem_id
       WHERE m.owner = ? ORDER BY m.created_at DESC`,
    )
    .all(owner) as {
    category: string;
    student_note: string;
    reflected_at: number;
    created_at: number;
    slug: string;
    title_ar: string;
  }[];
  const byCategory = new Map<string, CategoryRow & { problemIds: Set<string> }>();
  for (const row of rows) {
    const entry =
      byCategory.get(row.category) ??
      ({ category: row.category, mistakes: 0, problems: 0, reflected: 0, lastAt: 0, notes: [], problemIds: new Set<string>() } as CategoryRow & {
        problemIds: Set<string>;
      });
    entry.mistakes += 1;
    entry.problemIds.add(row.slug);
    if (row.reflected_at > 0) entry.reflected += 1;
    if (!entry.lastAt || row.created_at > entry.lastAt) entry.lastAt = row.created_at;
    if (row.student_note && entry.notes.length < 3) {
      entry.notes.push({ slug: row.slug, title_ar: row.title_ar, note: row.student_note, at: row.created_at });
    }
    byCategory.set(row.category, entry);
  }
  return [...byCategory.values()]
    .map(({ problemIds, ...rest }) => ({ ...rest, problems: problemIds.size }))
    .sort((a, b) => b.mistakes - a.mistakes);
}

/** The most recent diagnosis per problem for a visitor, newest first. */
export function recentDiagnoses(owner: string, limit = 12): (MistakeRow & { slug: string; title_ar: string })[] {
  if (!owner) return [];
  return getDb()
    .prepare(
      `SELECT m.*, p.slug, p.title_ar FROM mistakes m JOIN problems p ON p.id = m.problem_id
       WHERE m.owner = ? ORDER BY m.created_at DESC LIMIT ?`,
    )
    .all(owner, limit) as (MistakeRow & { slug: string; title_ar: string })[];
}

export interface FlagRow {
  id: number;
  submission_id: string;
  kind: string;
  detail: string;
  created_at: number;
}

/** Records a flag against a submission (duplicate body, suspicious similarity). */
export function flagSubmission(submissionId: string, kind: string, detail: string) {
  getDb()
    .prepare("INSERT INTO submission_flags (submission_id, kind, detail, created_at) VALUES (?, ?, ?, ?)")
    .run(submissionId, kind, detail, Date.now());
}

export function recentFlags(limit = 25): FlagRow[] {
  return getDb()
    .prepare("SELECT id, submission_id, kind, detail, created_at FROM submission_flags ORDER BY id DESC LIMIT ?")
    .all(limit) as FlagRow[];
}

export function countFlags(): number {
  return (getDb().prepare("SELECT COUNT(*) AS n FROM submission_flags").get() as { n: number }).n;
}

/**
 * Looks for an earlier submission of the same problem with an identical code
 * fingerprint. The first submission is not a duplicate; the second one is.
 */
export function findDuplicate(problemId: number, fingerprint: string, exceptId: string): { id: string; guest_id: string; created_at: number } | null {
  const row = getDb()
    .prepare(
      `SELECT id, guest_id, created_at FROM submissions
       WHERE problem_id = ? AND fingerprint = ? AND id != ? ORDER BY created_at ASC LIMIT 1`,
    )
    .get(problemId, fingerprint, exceptId) as { id: string; guest_id: string; created_at: number } | undefined;
  return row ?? null;
}

export interface AuditRow {
  id: number;
  actor: string;
  action: string;
  target: string;
  detail: string;
  created_at: number;
}

/** Records an owner action. Called from every admin server action. */
export function audit(actor: string, action: string, target = "", detail = "") {
  getDb()
    .prepare("INSERT INTO admin_audit (actor, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(actor, action, target, detail.slice(0, 500), Date.now());
}

export function recentAudit(limit = 50): AuditRow[] {
  return getDb()
    .prepare("SELECT id, actor, action, target, detail, created_at FROM admin_audit ORDER BY id DESC LIMIT ?")
    .all(limit) as AuditRow[];
}

export function getSettings(): Record<string, string> {
  const rows = getDb().prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export function listMaterialIds(): number[] {
  const rows = getDb().prepare("SELECT id FROM materials ORDER BY id ASC").all() as { id: number }[];
  return rows.map((row) => row.id);
}

export function curriculumStats() {
  return memo("curriculumStats", () => {
    const db = getDb();
    return {
      boxes: (db.prepare("SELECT COUNT(*) AS n FROM boxes").get() as { n: number }).n,
      materials: (db.prepare("SELECT COUNT(*) AS n FROM materials").get() as { n: number }).n,
    };
  });
}

export interface TrackVideoRow {
  box_slug: string;
  youtube_id: string;
  title: string;
  channel: string;
  position: number;
}

/** The curated lessons for one track, in the order they were written down. */
export function videosForBox(boxSlug: string): TrackVideoRow[] {
  return getDb()
    .prepare("SELECT box_slug, youtube_id, title, channel, position FROM track_videos WHERE box_slug = ? ORDER BY position ASC, id ASC")
    .all(boxSlug) as TrackVideoRow[];
}

/** Writes the curated list into the table so pages can query it like any other content. */
export function syncTrackVideos(
  db: Database.Database,
  list: { boxSlug: string; youtubeId: string; title: string; channel: string }[],
): void {
  const insert = db.prepare(
    `INSERT INTO track_videos (box_slug, youtube_id, title, channel, position) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(box_slug, youtube_id) DO UPDATE SET title = excluded.title, channel = excluded.channel, position = excluded.position`,
  );
  const run = db.transaction(() => {
    // The list below is the whole truth: a video removed from it must leave the
    // track too, otherwise a replaced lesson stays on the page forever.
    db.prepare("DELETE FROM track_videos").run();
    list.forEach((video, index) => insert.run(video.boxSlug, video.youtubeId, video.title, video.channel, index));
  });
  run();
}

export interface WeaknessSummary {
  classified: number;
  kinds: number;
  solved: number;
}

/** The three headline numbers above the weakness map. */
export function weaknessSummary(owner: string): WeaknessSummary {
  if (!owner) return { classified: 0, kinds: 0, solved: 0 };
  const db = getDb();
  const classified = (db.prepare("SELECT COUNT(*) AS n FROM mistakes WHERE owner = ?").get(owner) as { n: number }).n;
  const kinds = (
    db.prepare("SELECT COUNT(DISTINCT category) AS n FROM mistakes WHERE owner = ?").get(owner) as { n: number }
  ).n;
  const solved = (
    db.prepare("SELECT COUNT(DISTINCT problem_id) AS n FROM submissions WHERE owner = ? AND verdict = 'AC'").get(owner) as { n: number }
  ).n;
  return { classified, kinds, solved };
}

/* ------------------------------- visits ------------------------------- */

export interface VisitorRow {
  visitor: string;
  visits: number;
  firstAt: number;
  lastAt: number;
  userId: number | null;
  email: string;
  name: string;
  role: string;
}

/** An admin the owner named by email before that person had an account. */
export interface AdminGrant {
  email: string;
  created_at: number;
  created_by: string;
}

export function listAdminGrants(): AdminGrant[] {
  return getDb().prepare("SELECT email, created_at, created_by FROM admin_grants ORDER BY created_at DESC").all() as AdminGrant[];
}

export function adminGrantFor(email: string): boolean {
  const row = getDb().prepare("SELECT 1 AS yes FROM admin_grants WHERE email = ?").get(email.trim().toLowerCase());
  return Boolean(row);
}

export function grantAdmin(email: string, by: string) {
  getDb()
    .prepare("INSERT INTO admin_grants (email, created_at, created_by) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING")
    .run(email.trim().toLowerCase(), Math.floor(Date.now() / 1000), by);
}

export function revokeAdminGrant(email: string) {
  getDb().prepare("DELETE FROM admin_grants WHERE email = ?").run(email.trim().toLowerCase());
}

/**
 * A visitor the owner deleted on purpose. The id is remembered so the next page
 * view from that browser cannot quietly put the row back.
 */
export function isVisitorBlocked(visitor: string): boolean {
  if (!visitor) return false;
  return Boolean(getDb().prepare("SELECT 1 AS yes FROM blocked_visitors WHERE visitor = ?").get(visitor));
}

export function blockVisitor(visitor: string, by: string) {
  if (!visitor) return;
  getDb()
    .prepare("INSERT INTO blocked_visitors (visitor, created_at, by) VALUES (?, ?, ?) ON CONFLICT(visitor) DO NOTHING")
    .run(visitor, Math.floor(Date.now() / 1000), by);
}

/** Records one page view. Repeat views of the same path within 20s are ignored. */
export function recordVisit(input: { visitor: string; path: string; ip: string; ua: string; userId: number | null }) {
  if (!input.visitor) return;
  const db = getDb();
  if (isVisitorBlocked(input.visitor)) return;
  const recent = db
    .prepare("SELECT id FROM visits WHERE visitor = ? AND path = ? AND ts > ? LIMIT 1")
    .get(input.visitor, input.path, Math.floor(Date.now() / 1000) - 20);
  if (recent) return;
  db.prepare("INSERT INTO visits (ts, path, visitor, ip, ua, user_id) VALUES (?, ?, ?, ?, ?, ?)").run(
    Math.floor(Date.now() / 1000),
    input.path.slice(0, 300),
    input.visitor,
    input.ip.slice(0, 60),
    input.ua.slice(0, 300),
    input.userId,
  );
}

/** Links everything a visitor did before signing in to the account they signed into. */
export function linkVisits(visitor: string, userId: number) {
  if (!visitor) return;
  getDb().prepare("UPDATE visits SET user_id = ? WHERE visitor = ? AND user_id IS NULL").run(userId, visitor);
}

/** Everyone who has entered, newest first, with the account when there is one. */
export function listVisitors(limit = 200): VisitorRow[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT v.visitor AS visitor, COUNT(*) AS visits, MIN(v.ts) AS firstAt, MAX(v.ts) AS lastAt,
              (SELECT user_id FROM visits WHERE visitor = v.visitor AND user_id IS NOT NULL ORDER BY ts DESC LIMIT 1) AS userId
       FROM visits v
       GROUP BY v.visitor
       ORDER BY lastAt DESC
       LIMIT ?`,
    )
    .all(limit) as { visitor: string; visits: number; firstAt: number; lastAt: number; userId: number | null }[];
  return rows.map((row) => {
    let email = "";
    let name = "";
    let role = "visitor";
    if (row.userId) {
      const user = db.prepare("SELECT email, display_name, role FROM users WHERE id = ?").get(row.userId) as
        | { email: string; display_name: string; role: string }
        | undefined;
      if (user) {
        email = user.email;
        name = user.display_name;
        role = user.role;
      }
    }
    // A visitor who never signed up still has a row of their own, with the name
    // the platform gave them. Reading it here is what puts a name on the list
    // instead of a dash.
    if (!email && !name) {
      const guest = db.prepare("SELECT email, display_name, role FROM users WHERE guest_id = ? LIMIT 1").get(row.visitor) as
        | { email: string; display_name: string; role: string }
        | undefined;
      if (guest) {
        email = guest.email;
        name = guest.display_name;
        role = guest.role;
      }
    }
    // The name the visitor typed themselves wins over every label the platform
    // made up, and it is the only place a guest name can live.
    if (!name) {
      const typed = db.prepare("SELECT name FROM guest_names WHERE guest_id = ?").get(row.visitor) as
        | { name: string }
        | undefined;
      if (typed?.name) name = typed.name;
    }
    // A visitor who never signed up and never typed a name gets the label the
    // platform uses for them instead of an empty cell.
    if (!name) name = `زائر ${row.visitor.slice(0, 6)}`;
    return { ...row, email, name, role };
  });
}

/**
 * Removes a person from the visitors list. Someone with no account loses the
 * record and the visitor id is remembered, so a page view from that browser
 * cannot bring the row back. An account keeps the account and only loses its
 * visit history, which starts again the next time they open the site.
 */
export function deleteVisitor(visitor: string, by = "") {
  const db = getDb();
  const guest = db.prepare("SELECT id FROM users WHERE guest_id = ? AND role = 'guest'").get(visitor) as
    | { id: number }
    | undefined;
  db.prepare("DELETE FROM visits WHERE visitor = ?").run(visitor);
  if (guest) db.prepare("DELETE FROM users WHERE id = ?").run(guest.id);
  const account = db.prepare("SELECT 1 AS yes FROM users WHERE guest_id = ? AND role <> 'guest'").get(visitor);
  if (!account) blockVisitor(visitor, by);
}

/**
 * Removes one attempt with everything that hung off it, so a deleted attempt
 * leaves no trace: its flags, its classified mistakes, and the rating row of an
 * owner who has nothing accepted left. Returns null when the attempt is gone.
 */
export function deleteSubmission(id: string): { owner: string; problemId: number } | null {
  const db = getDb();
  const row = db.prepare("SELECT id, owner, problem_id FROM submissions WHERE id = ?").get(id) as
    | { id: string; owner: string; problem_id: number }
    | undefined;
  if (!row) return null;
  db.prepare("DELETE FROM submissions WHERE id = ?").run(id);
  db.prepare("DELETE FROM submission_flags WHERE submission_id = ?").run(id);
  db.prepare("DELETE FROM mistakes WHERE submission_id = ?").run(id);
  const accepted = db
    .prepare("SELECT COUNT(*) AS n FROM submissions WHERE owner = ? AND verdict = 'AC'")
    .get(row.owner) as { n: number };
  if (accepted.n === 0) db.prepare("DELETE FROM ratings WHERE owner = ?").run(row.owner);
  return { owner: row.owner, problemId: row.problem_id };
}

/** The numbers the panel shows, counted once so every page agrees. */
export interface PeopleCounts {
  visitors: number;
  guests: number;
  withAccount: number;
  accounts: number;
  students: number;
  admins: number;
}

/**
 * A visitor row carries a placeholder address of its own so that users.email
 * stays unique, so an address alone does not make somebody an account. A real
 * account is a row that is not a guest and not one of those placeholders.
 */
const REAL_ACCOUNT = "role <> 'guest' AND email <> '' AND email NOT LIKE 'guest:%@visitor.local'";

export function peopleCounts(): PeopleCounts {
  const db = getDb();
  const one = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
  const visitors = one("SELECT COUNT(DISTINCT visitor) AS n FROM visits");
  const accounts = one(`SELECT COUNT(*) AS n FROM users WHERE ${REAL_ACCOUNT}`);
  const students = one(`SELECT COUNT(*) AS n FROM users WHERE role = 'student' AND ${REAL_ACCOUNT}`);
  const admins = one(`SELECT COUNT(*) AS n FROM users WHERE role IN ('owner', 'admin') AND ${REAL_ACCOUNT}`);
  const guests = one(`SELECT COUNT(*) AS n FROM (
      SELECT v.visitor AS visitor,
             (SELECT u.email FROM visits x JOIN users u ON u.id = x.user_id
               WHERE x.visitor = v.visitor AND x.user_id IS NOT NULL ORDER BY x.ts DESC LIMIT 1) AS email
      FROM visits v GROUP BY v.visitor
    ) t WHERE email IS NULL OR email = ''`);
  // The visitors tab asks how many of the people it lists already have an
  // account, which is not the same question as how many accounts exist.
  const withAccount = Math.max(0, visitors - guests);
  return { visitors, guests, withAccount, accounts, students, admins };
}


/* --------------------------- one student's work --------------------------- */

export interface OwnerSubmissionRow {
  id: string;
  verdict: string;
  language: string;
  passed: number;
  total: number;
  failed_idx: number | null;
  runtime_ms: number;
  created_at: number;
  title_ar: string;
  slug: string;
}

/**
 * Every attempt this student made, newest first. Read by owner string, so a
 * signed-in student sees the same list on any device and a visitor sees the work
 * they did in this browser.
 */
export function submissionsForOwner(owner: string, verdict = "", limit = 100): OwnerSubmissionRow[] {
  if (!owner) return [];
  return getDb()
    .prepare(
      `SELECT s.id, s.verdict, s.language, s.passed, s.total, s.failed_idx, s.runtime_ms, s.created_at,
              p.title_ar, p.slug
       FROM submissions s JOIN problems p ON p.id = s.problem_id
       WHERE s.owner = ? AND (? = '' OR s.verdict = ?) ORDER BY s.created_at DESC LIMIT ?`,
    )
    .all(owner, verdict, verdict, limit) as OwnerSubmissionRow[];
}

/** Problem slugs this student has an accepted submission on. */
export function solvedSlugsForOwner(owner: string): Set<string> {
  if (!owner) return new Set<string>();
  const rows = getDb()
    .prepare(
      `SELECT DISTINCT p.slug AS slug FROM submissions s JOIN problems p ON p.id = s.problem_id
       WHERE s.owner = ? AND s.verdict = 'AC'`,
    )
    .all(owner) as { slug: string }[];
  return new Set(rows.map((row) => row.slug));
}
