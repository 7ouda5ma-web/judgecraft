/**
 * Migrates the problem bank, curriculum and quizzes out of a copy of the old
 * platform's SQLite database into the JSON files this codebase seeds from.
 *
 * The database copy is the operator's own data. It is opened read-only and only
 * the content tables are read: problems, tests, boxes, materials, quizzes and
 * quiz questions. Users, sessions, submissions and audit rows are never read.
 *
 *   node scripts/import-legacy-db.mjs /tmp/old.db
 */
import { readFile, writeFile } from "node:fs/promises";
import Database from "better-sqlite3";

const SOURCE = process.argv[2] || "/tmp/old.db";
const BANK = "src/lib/content/legacy-bank.json";
const CURRICULUM = "src/lib/content/legacy-curriculum.json";

const DIFFICULTY = { "سهل": "easy", "متوسط": "medium", "صعب": "hard" };

const db = new Database(SOURCE, { readonly: true, fileMustExist: true });

// Keep any topics already recorded for a slug: the old table leaves the column
// empty for most rows, and the topic filter on /problems reads from it.
const previous = new Map();
try {
  for (const item of JSON.parse(await readFile(BANK, "utf8"))) previous.set(item.slug, item);
} catch {
  /* first run: no previous bank */
}

const testsByProblem = new Map();
for (const row of db
  .prepare("SELECT problem_id, idx, input, expected, visible FROM tests ORDER BY problem_id, idx")
  .all()) {
  if (!testsByProblem.has(row.problem_id)) testsByProblem.set(row.problem_id, []);
  testsByProblem.get(row.problem_id).push({
    input: row.input ?? "",
    expected: (row.expected ?? "").replace(/\s+$/g, ""),
    visible: Boolean(row.visible),
  });
}

const problems = db
  .prepare(
    `SELECT id, slug, title_ar, title_en, difficulty, statement_md, statement_md_en, constraints_ar,
            constraints_en, editorial_ar, editorial_en, time_limit_ms, memory_limit_mb, starter_py,
            starter_cpp, topics, position
     FROM problems ORDER BY position, id`,
  )
  .all()
  .map((row) => {
    const tests = testsByProblem.get(row.id) ?? [];
    const before = previous.get(row.slug);
    let topics = before?.topics ?? [];
    if (!topics.length && row.topics) {
      try {
        const parsed = JSON.parse(row.topics);
        if (Array.isArray(parsed)) topics = parsed;
      } catch {
        /* plain string column: ignore */
      }
    }
    return {
      slug: row.slug,
      titleAr: row.title_ar,
      titleEn: row.title_en || before?.titleEn || row.slug,
      difficulty: DIFFICULTY[row.difficulty] ?? "easy",
      topics,
      statementMd: row.statement_md ?? "",
      statementEn: row.statement_md_en ?? "",
      constraintsAr: row.constraints_ar ?? "",
      constraintsEn: row.constraints_en ?? "",
      editorialAr: row.editorial_ar ?? "",
      editorialEn: row.editorial_en ?? "",
      timeLimitMs: row.time_limit_ms ?? 2000,
      memoryLimitMb: row.memory_limit_mb ?? 256,
      starterPy: row.starter_py ?? "",
      starterCpp: row.starter_cpp ?? "",
      sampleCount: tests.filter((test) => test.visible).length,
      tests,
    };
  });

await writeFile(BANK, `${JSON.stringify(problems, null, 1)}\n`);
const testCount = problems.reduce((sum, p) => sum + p.tests.length, 0);
const hidden = problems.reduce((sum, p) => sum + p.tests.filter((t) => !t.visible).length, 0);
console.log(`wrote ${problems.length} problems, ${testCount} tests (${hidden} hidden) to ${BANK}`);

const slugById = new Map(db.prepare("SELECT id, slug FROM problems").all().map((r) => [r.id, r.slug]));

const questionsByQuiz = new Map();
for (const row of db.prepare("SELECT * FROM quiz_questions ORDER BY quiz_id, idx").all()) {
  if (!questionsByQuiz.has(row.quiz_id)) questionsByQuiz.set(row.quiz_id, []);
  const parse = (value, fallback) => {
    if (value === null || value === undefined || value === "") return fallback;
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  };
  questionsByQuiz.get(row.quiz_id).push({
    idx: row.idx,
    type: row.type ?? "mcq",
    prompt: row.prompt ?? "",
    options: parse(row.options, []),
    correct: parse(row.correct, null),
    acceptable: parse(row.acceptable, []),
    explanation: row.explanation ?? "",
  });
}

const quizByMaterial = new Map();
for (const row of db.prepare("SELECT * FROM quizzes").all()) {
  quizByMaterial.set(row.material_id, {
    slug: row.slug,
    titleAr: row.title_ar ?? "",
    passPct: row.pass_pct ?? 60,
    timeLimitMin: row.time_limit_min ?? null,
    questions: questionsByQuiz.get(row.id) ?? [],
  });
}

const materialsByBox = new Map();
for (const row of db.prepare("SELECT * FROM materials ORDER BY box_id, position, id").all()) {
  if (!materialsByBox.has(row.box_id)) materialsByBox.set(row.box_id, []);
  materialsByBox.get(row.box_id).push({
    kind: row.kind ?? "lesson",
    titleAr: row.title_ar ?? "",
    bodyMd: row.body_md ?? "",
    problemSlug: row.problem_id ? (slugById.get(row.problem_id) ?? null) : null,
    quiz: quizByMaterial.get(row.id) ?? null,
  });
}

const boxes = db
  .prepare("SELECT * FROM boxes ORDER BY position, id")
  .all()
  .map((box) => ({
    slug: box.slug,
    titleAr: box.title_ar,
    subtitleAr: box.subtitle_ar ?? "",
    descriptionAr: box.description_ar ?? "",
    color: box.color ?? "",
    icon: box.icon ?? "",
    materials: materialsByBox.get(box.id) ?? [],
  }));

await writeFile(CURRICULUM, `${JSON.stringify(boxes, null, 1)}\n`);
const materialCount = boxes.reduce((sum, box) => sum + box.materials.length, 0);
const quizCount = boxes.reduce((sum, box) => sum + box.materials.filter((m) => m.quiz).length, 0);
const questionCount = boxes.reduce(
  (sum, box) => sum + box.materials.reduce((n, m) => n + (m.quiz?.questions.length ?? 0), 0),
  0,
);
const withBody = boxes.reduce((sum, box) => sum + box.materials.filter((m) => m.bodyMd).length, 0);
console.log(
  `wrote ${boxes.length} boxes, ${materialCount} materials (${withBody} with a body), ` +
    `${quizCount} quizzes, ${questionCount} questions to ${CURRICULUM}`,
);
db.close();
