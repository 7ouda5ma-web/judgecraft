/**
 * Freezes the expected output of every test case by running the reference solutions,
 * then cross-checks that the C++ reference agrees with the Python one.
 * Output: src/lib/content/tests.generated.json (committed).
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PROBLEMS } from "../src/lib/content/problems.ts";

function run(cmd: string, args: string[], input: string, cwd: string) {
  const res = spawnSync(cmd, args, {
    input,
    cwd,
    timeout: 20_000,
    maxBuffer: 16 * 1024 * 1024,
    encoding: "utf8",
  });
  return { out: (res.stdout ?? "").trim(), err: (res.stderr ?? "").trim(), code: res.status };
}

const work = mkdtempSync(path.join(tmpdir(), "jc-freeze-"));
const frozen: Record<string, string[]> = {};
let failures = 0;

for (const problem of PROBLEMS) {
  const dir = mkdtempSync(path.join(work, "p-"));
  writeFileSync(path.join(dir, "main.py"), problem.referencePy);
  writeFileSync(path.join(dir, "main.cpp"), problem.referenceCpp);
  const compile = run("g++", ["-O2", "-std=c++17", "-pipe", "-o", "main", "main.cpp"], "", dir);
  if (compile.code !== 0) {
    console.error(`CE (reference) ${problem.slug}: ${compile.err}`);
    failures += 1;
    continue;
  }
  frozen[problem.slug] = [];
  problem.tests.forEach((input, idx) => {
    const py = run("python3", ["main.py"], input, dir);
    const cpp = run("./main", [], input, dir);
    if (py.code !== 0) {
      console.error(`PY failed ${problem.slug} #${idx}: ${py.err}`);
      failures += 1;
    }
    if (py.out !== cpp.out) {
      console.error(`MISMATCH ${problem.slug} #${idx}\n  py : ${py.out}\n  cpp: ${cpp.out}`);
      failures += 1;
    }
    frozen[problem.slug].push(py.out);
  });
  console.log(`${problem.slug}: ${problem.tests.length} tests frozen`);
}

rmSync(work, { recursive: true, force: true });
if (failures > 0) {
  console.error(`\n${failures} problem(s) failed validation — not writing output.`);
  process.exit(1);
}
writeFileSync(
  path.join(process.cwd(), "src/lib/content/tests.generated.json"),
  `${JSON.stringify(frozen, null, 2)}\n`,
);
console.log(`\nWrote tests.generated.json for ${Object.keys(frozen).length} problems.`);
