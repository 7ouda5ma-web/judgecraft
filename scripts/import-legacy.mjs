/**
 * Migrates the problem bank from the running JudgeCraft platform into a JSON file
 * that this codebase seeds from. Content only: statements, constraints, starters,
 * samples and editorials. No code is copied from the old project.
 *
 *   node scripts/import-legacy.mjs [base-url] [out-file]
 */
import { writeFile } from "node:fs/promises";

const BASE = process.argv[2] || "https://thejudgecraft.xyz";
const OUT = process.argv[3] || "src/lib/content/legacy-bank.json";
const CONCURRENCY = 6;

const DIFFICULTY = { "سهل": "easy", "متوسط": "medium", "صعب": "hard" };

async function getJson(path, tries = 4) {
  for (let attempt = 1; attempt <= tries; attempt += 1) {
    try {
      const response = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt === tries) throw error;
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }
}

const list = await getJson("/api/problems");
const summaries = list.problems ?? [];
console.log(`listed ${summaries.length} problems`);

const out = [];
let index = 0;

async function worker() {
  while (index < summaries.length) {
    const item = summaries[index];
    index += 1;
    try {
      const detail = await getJson(`/api/problems/${item.slug}`);
      const problem = detail.problem ?? {};
      const samples = Array.isArray(detail.samples) ? detail.samples : [];
      out.push({
        slug: problem.slug ?? item.slug,
        titleAr: problem.title_ar ?? item.title_ar,
        titleEn: problem.title_en || item.title_en || "",
        difficulty: DIFFICULTY[problem.difficulty] ?? DIFFICULTY[item.difficulty] ?? "easy",
        topics: Array.isArray(problem.topics) ? problem.topics : [],
        statementMd: problem.statement_md ?? "",
        statementEn: problem.statement_md_en ?? "",
        constraintsAr: problem.constraints_ar ?? "",
        constraintsEn: problem.constraints_en ?? "",
        editorialAr: problem.editorial_ar ?? "",
        editorialEn: problem.editorial_en ?? "",
        timeLimitMs: problem.time_limit_ms ?? item.time_limit_ms ?? 2000,
        memoryLimitMb: problem.memory_limit_mb ?? item.memory_limit_mb ?? 256,
        starterPy: problem.starter?.python ?? "",
        starterCpp: problem.starter?.cpp ?? "",
        sampleCount: samples.length,
        tests: samples.map((sample) => ({
          input: sample.input ?? "",
          expected: (sample.expected ?? "").replace(/\s+$/g, ""),
          visible: true,
        })),
      });
      if (out.length % 50 === 0) console.log(`  ${out.length} imported`);
    } catch (error) {
      console.error(`  failed ${item.slug}: ${error.message}`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));
out.sort((a, b) => a.titleAr.localeCompare(b.titleAr, "ar"));
await writeFile(OUT, `${JSON.stringify(out, null, 1)}\n`);
const withSamples = out.filter((p) => p.tests.length > 0).length;
console.log(`wrote ${out.length} problems to ${OUT} (${withSamples} with sample tests)`);
