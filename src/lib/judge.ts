import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { mkdtemp, rm, writeFile, access, chmod } from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { compileMessage, limitMessage, runtimeMessage, sanitizeTechnical, wrongAnswerMessage } from "./judge-messages";

export type Verdict = "AC" | "WA" | "TLE" | "RTE" | "CE" | "OLE";
export type Language = "python" | "cpp" | "c" | "java" | "js";

export interface TestCase {
  idx: number;
  input: string;
  expected: string;
  /** 1 when the student can see this test as an example on the problem page. */
  visible?: number;
}

export interface TestOutcome {
  idx: number;
  verdict: Verdict;
  runtimeMs: number;
}

export interface JudgeResult {
  verdict: Verdict;
  passed: number;
  total: number;
  runtimeMs: number;
  failedIdx: number | null;
  detailAr: string;
  tests: TestOutcome[];
  compileOutput?: string;
}

const MAX_OUTPUT_BYTES = Number(process.env.JUDGE_MAX_OUTPUT_BYTES || 1_048_576);
const COMPILE_TIMEOUT_MS = Number(process.env.JUDGE_COMPILE_TIMEOUT_S || 10) * 1000;
const MAX_CONCURRENT = Math.max(1, Number(process.env.JUDGE_MAX_CONCURRENT || 3));
const RUNNER_BIN = process.env.JUDGE_RUNNER_BIN || "/usr/local/bin/jcrun";

/** Marks a compile step whose toolchain was not there at all. */
const COMPILER_UNAVAILABLE = "\u0000compiler-unavailable";
const COMPILER_UNAVAILABLE_AR =
  "مش قادرين نشغّل مترجم اللغة دي دلوقتي. جرّب لغة تانية، أو أعد المحاولة بعد شوية.";

/**
 * The single switch that stops every public code execution. Default is on, so
 * nothing changes until someone sets JUDGE_EXECUTION=off; that value alone
 * pauses the judge and the playground while every other page keeps working.
 */
export function executionPaused(): boolean {
  const value = (process.env.JUDGE_EXECUTION || "on").trim().toLowerCase();
  return value === "off" || value === "0" || value === "false" || value === "paused";
}

/** Fail closed: without the hardened launcher, code does not run at all. */
function unhardenedAllowed(): boolean {
  return (process.env.JUDGE_ALLOW_UNHARDENED || "").trim() === "1";
}

export const EXECUTION_PAUSED_AR =
  "تشغيل الكود متوقف مؤقتًا لأعمال صيانة على بيئة التشغيل. باقي المنصة شغال عادي، ويمكنك القراءة والتدريب وسؤال سقراط.";

interface RunOptions {
  cwd: string;
  input: string;
  timeoutMs: number;
  maxBytes?: number;
}

interface RunResult {
  stdout: string;
  stderr: string;
  code: number | null;
  timeMs: number;
  timedOut: boolean;
  overflow: boolean;
  /** The tool itself could not be started (a missing compiler, a bad image). */
  spawnFailed?: boolean;
}

function spawnCollect(command: string, args: string[], opts: RunOptions): Promise<RunResult> {
  return new Promise((resolve) => {
    const started = performance.now();
    const maxBytes = opts.maxBytes ?? MAX_OUTPUT_BYTES;
    let stdout = "";
    let stderr = "";
    let overflow = false;
    let timedOut = false;
    let spawnFailed = false;
    let settled = false;

    // A deliberately minimal environment: the judge must never hand the model key,
    // the session secret or any other server variable to student code.
    const child = spawn(command, args, {
      cwd: opts.cwd,
      env: {
        PATH: "/usr/local/bin:/usr/bin:/bin",
        LANG: "C.UTF-8",
        LC_ALL: "C.UTF-8",
        HOME: opts.cwd,
        TMPDIR: opts.cwd,
      } as unknown as NodeJS.ProcessEnv,
      stdio: ["pipe", "pipe", "pipe"],
    }) as ChildProcessWithoutNullStreams;

    const finish = (code: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        stdout,
        stderr,
        code,
        timeMs: Math.round(performance.now() - started),
        timedOut,
        overflow,
        spawnFailed,
      });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, opts.timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      if (stdout.length + chunk.length > maxBytes) {
        overflow = true;
        child.kill("SIGKILL");
        return;
      }
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < 8192) stderr += chunk.toString("utf8");
    });
    child.on("error", () => {
      spawnFailed = true;
      finish(null);
    });
    child.on("close", (code) => finish(code));
    child.stdin.on("error", () => {
      /* the child may exit before reading all of its input */
    });
    child.stdin.end(opts.input);
  });
}

let hardenedCache: boolean | null = null;

/** The hardened runner (jcrun) blocks socket syscalls with seccomp and applies rlimits. */
async function hasHardenedRunner(): Promise<boolean> {
  if (hardenedCache !== null) return hardenedCache;
  try {
    await access(RUNNER_BIN, fsConstants.X_OK);
    hardenedCache = true;
  } catch {
    hardenedCache = false;
  }
  return hardenedCache;
}

/**
 * How each language's program is started inside the sandbox. Java gets a heap
 * capped at the problem's memory limit plus fixed metaspace and code-cache
 * sizes, so the JVM starts inside the address-space rlimit instead of reserving
 * gigabytes it never touches.
 */
function invocationTarget(language: Language, execPath: string): string[] {
  if (language === "cpp" || language === "c") return [execPath];
  if (language === "java") {
    const heap = Math.max(64, Number(process.env.JUDGE_JAVA_HEAP_MB || 256));
    return [
      "java",
      `-Xmx${heap}m`,
      "-Xss512k",
      "-XX:MaxMetaspaceSize=96m",
      "-XX:ReservedCodeCacheSize=48m",
      "-XX:CompressedClassSpaceSize=32m",
      "-XX:+UseSerialGC",
      "-XX:-UsePerfData",
      "-Djava.security.egd=file:/dev/urandom",
      "-cp",
      path.dirname(execPath),
      "Main",
    ];
  }
  if (language === "js") {
    // V8 keeps a heap the problem's limit caps, while the address-space limit stays
    // loose enough for the runtime's own reservations (see effectiveMemoryMb).
    const heap = Math.max(64, Number(process.env.JUDGE_JS_HEAP_MB || 256));
    return ["node", `--max-old-space-size=${heap}`, execPath];
  }
  return ["python3", execPath];
}

/** Compiles the source for a language that needs it; returns the run target. */
async function compileSource(
  language: Language,
  code: string,
  dir: string,
): Promise<{ execPath?: string; error?: { output: string } }> {
  if (language === "python") {
    await writeFile(path.join(dir, "main.py"), code);
    return { execPath: path.join(dir, "main.py") };
  }
  if (language === "js") {
    // Node reads the file straight, so there is no compile step to report errors from.
    await writeFile(path.join(dir, "main.js"), code);
    return { execPath: path.join(dir, "main.js") };
  }
  const run = async (cmd: string, args: string[]) => {
    const compile = await spawnCollect(cmd, args, { cwd: dir, input: "", timeoutMs: COMPILE_TIMEOUT_MS, maxBytes: 65_536 });
    // A compiler that could not start is not the student's syntax error.
    if (compile.spawnFailed) return COMPILER_UNAVAILABLE;
    return compile.code === 0 ? null : (compile.stderr || compile.stdout).slice(0, 4000);
  };
  if (language === "c") {
    await writeFile(path.join(dir, "main.c"), code);
    const err = await run("gcc", ["-O2", "-std=c17", "-pipe", "-o", "main", "main.c"]);
    return err ? { error: { output: err } } : { execPath: path.join(dir, "main") };
  }
  if (language === "java") {
    await writeFile(path.join(dir, "Main.java"), code);
    const err = await run("javac", ["-encoding", "UTF-8", "-d", dir, "Main.java"]);
    return err ? { error: { output: err } } : { execPath: path.join(dir, "Main.class") };
  }
  await writeFile(path.join(dir, "main.cpp"), code);
  const err = await run("g++", ["-O2", "-std=c++17", "-pipe", "-o", "main", "main.cpp"]);
  return err ? { error: { output: err } } : { execPath: path.join(dir, "main") };
}

function buildInvocation(language: Language, execPath: string, memoryMb: number, timeoutMs: number, hardened: boolean) {
  const memoryKb = String(Math.max(memoryMb, 64) * 1024);
  const cpuSec = String(Math.max(1, Math.ceil(timeoutMs / 1000) + 1));
  if (hardened) {
    return { command: RUNNER_BIN, args: [memoryKb, cpuSec, ...invocationTarget(language, execPath)] };
  }
  const target = invocationTarget(language, execPath);
  return {
    command: "/bin/bash",
    args: [
      "-c",
      `ulimit -v ${memoryKb} 2>/dev/null; ulimit -t ${cpuSec} 2>/dev/null; ulimit -f 2048 2>/dev/null; exec "$@"`,
      "jc",
      ...target,
    ],
  };
}

function normalise(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n+$/g, "");
}

/**
 * The address-space limit is looser than the problem's memory limit for the two
 * runtimes that reserve memory they never touch: CPython allocates arenas, and
 * the JVM maps its own runtime. What a solution may hold is still the problem's
 * limit, because the Java heap is capped with -Xmx.
 */
function effectiveMemoryMb(language: Language, memoryMb: number): number {
  if (language === "python") return Math.max(memoryMb, 512);
  // The JVM reserves address space for thread stacks, the code cache and its own
  // mappings before it runs a line of student code; under 1 GB the address-space
  // limit stops it from even starting a thread. The heap a solution may hold is
  // still the problem's limit, because it is capped with -Xmx.
  if (language === "java") return Math.max(memoryMb, 2048);
  // V8 reserves address space for its heap cage and thread stacks up front; the
  // heap a solution may hold is still capped with --max-old-space-size.
  if (language === "js") return Math.max(memoryMb, 1024);
  return memoryMb;
}

export async function judgeSubmission(params: {
  language: Language;
  code: string;
  tests: TestCase[];
  timeLimitMs: number;
  memoryMb: number;
}): Promise<JudgeResult> {
  const { language, code, tests, timeLimitMs, memoryMb } = params;
  const total = tests.length;
  const bail = (verdict: Verdict, detailAr: string, extra: Partial<JudgeResult> = {}): JudgeResult => ({
    verdict,
    passed: 0,
    total,
    runtimeMs: 0,
    failedIdx: null,
    detailAr,
    tests: [],
    ...extra,
  });

  if (!code.trim()) return bail("CE", "لم يُرسل أي كود.");
  if (code.length > 200_000) return bail("CE", "الكود أطول من الحد المسموح (200 كيلوبايت).");
  if (total === 0) return bail("CE", "لا توجد اختبارات لهذه المسألة.");

  if (executionPaused()) return bail("CE", EXECUTION_PAUSED_AR);
  const hardened = await hasHardenedRunner();
  if (!hardened && !unhardenedAllowed()) return bail("CE", EXECUTION_PAUSED_AR);
  const dir = await mkdtemp(path.join(tmpdir(), "jc-run-"));
  // The launcher drops root before it execs the program, so the throwaway
  // directory has to be usable by the unprivileged user that runs the code.
  await chmod(dir, 0o777).catch(() => undefined);
  try {
    const built = await compileSource(language, code, dir);
    if (built.error) {
      if (built.error.output === COMPILER_UNAVAILABLE) return bail("CE", COMPILER_UNAVAILABLE_AR);
      // The compiler's words, with the server's paths taken out of them.
      const message = compileMessage(built.error.output, dir);
      return bail("CE", message.detailAr, { compileOutput: message.text });
    }
    const execPath = built.execPath as string;

    const outcomes: TestOutcome[] = [];
    let passed = 0;
    let firstFailure: { idx: number; verdict: Verdict } | null = null;
    let failingTest: TestCase | null = null;
    let failureRun: RunResult | null = null;
    let worstRuntime = 0;

    for (const test of tests) {
      const effectiveMemory = effectiveMemoryMb(language, memoryMb);
      const { command, args } = buildInvocation(language, execPath, effectiveMemory, timeLimitMs, hardened);
      const result = await spawnCollect(command, args, {
        cwd: dir,
        input: test.input,
        timeoutMs: timeLimitMs,
      });

      worstRuntime = Math.max(worstRuntime, result.timeMs);
      let verdict: Verdict;
      if (result.timedOut) verdict = "TLE";
      else if (result.overflow) verdict = "OLE";
      else if (result.code !== 0) verdict = "RTE";
      else if (normalise(result.stdout) !== normalise(test.expected)) verdict = "WA";
      else verdict = "AC";

      outcomes.push({ idx: test.idx, verdict, runtimeMs: result.timeMs });
      if (verdict === "AC") {
        passed += 1;
        continue;
      }
      firstFailure = { idx: test.idx, verdict };
      failingTest = test;
      failureRun = result;
      break;
    }

    if (!firstFailure) {
      return {
        verdict: "AC",
        passed,
        total,
        runtimeMs: worstRuntime,
        failedIdx: null,
        detailAr: `نجح في كل الاختبارات (${total}/${total}).`,
        tests: outcomes,
      };
    }

    // Every failure is explained in Arabic, and the technical text that goes
    // with it is cleaned of server paths and sandbox names first.
    const testNumber = firstFailure.idx + 1;
    let detailAr: string;
    let technical: string | undefined;
    if (firstFailure.verdict === "RTE") {
      const message = runtimeMessage(failureRun?.stderr ?? "", language, dir);
      detailAr = `${message.detailAr} (الاختبار رقم ${testNumber}).`;
      technical = message.text;
    } else if (firstFailure.verdict === "TLE" || firstFailure.verdict === "OLE") {
      detailAr = limitMessage(firstFailure.verdict, testNumber, timeLimitMs);
    } else if (firstFailure.verdict === "WA") {
      // The expected output is only ever repeated for a test the problem page
      // already shows as an example.
      const visible = failingTest?.visible === 1;
      detailAr = wrongAnswerMessage(testNumber, visible ? failingTest?.expected : undefined, visible ? failureRun?.stdout : undefined);
    } else {
      detailAr = `الكود وقف في الاختبار رقم ${testNumber}. راجع آخر خطوة قبل الوقوف.`;
    }
    return {
      verdict: firstFailure.verdict,
      passed,
      total,
      runtimeMs: worstRuntime,
      failedIdx: firstFailure.idx,
      detailAr,
      tests: outcomes,
      compileOutput: technical,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/* ------------------------- concurrency + judge readiness ------------------------- */

let active = 0;

/* A short waiting line in front of the runner. A burst of students should wait
   their turn for a few seconds, not be turned away: only a queue that is itself
   full gets a refusal. */
const QUEUE_MAX = Math.max(1, Number(process.env.JUDGE_QUEUE_MAX || 15));
const QUEUE_TIMEOUT_MS = Math.max(2_000, Number(process.env.JUDGE_QUEUE_TIMEOUT_MS || 30_000));

interface Waiter {
  grant: () => void;
  timer: NodeJS.Timeout;
}
const waiters: Waiter[] = [];

export function judgeLoad() {
  return { active, max: MAX_CONCURRENT, waiting: waiters.length, queue_max: QUEUE_MAX };
}

/** Waits for a runner slot. "full" and "timeout" are the only refusals. */
export async function acquireSlot(): Promise<"ok" | "full" | "timeout"> {
  if (active < MAX_CONCURRENT) {
    active += 1;
    return "ok";
  }
  if (waiters.length >= QUEUE_MAX) return "full";
  return new Promise((resolve) => {
    const waiter: Waiter = {
      grant: () => {
        // The slot is handed over, not added: the run that finished already
        // counted it, so `active` stays at the cap while the line moves.
        clearTimeout(waiter.timer);
        resolve("ok");
      },
      timer: setTimeout(() => {
        const index = waiters.indexOf(waiter);
        if (index >= 0) waiters.splice(index, 1);
        resolve("timeout");
      }, QUEUE_TIMEOUT_MS),
    };
    waiters.push(waiter);
  });
}

export function releaseSlot() {
  // A slot that frees up goes straight to the next in line, so the queue moves
  // on the same tick the runner is done.
  const next = waiters.shift();
  if (next) next.grant();
  else active = Math.max(0, active - 1);
}

let readyCache: { at: number; value: boolean } | null = null;

export async function judgeReady(): Promise<boolean> {
  if (readyCache && Date.now() - readyCache.at < 60_000) return readyCache.value;
  const probe = async (cmd: string, args: string[]) => {
    const res = await spawnCollect(cmd, args, { cwd: tmpdir(), input: "", timeoutMs: 5000 });
    return res.code === 0;
  };
  const [cpp, py, cc, java, js] = await Promise.all([
    probe("g++", ["--version"]),
    probe("python3", ["--version"]),
    probe("gcc", ["--version"]),
    probe("javac", ["-version"]),
    probe("node", ["--version"]),
  ]);
  readyCache = { at: Date.now(), value: cpp && py && cc && java && js };
  return readyCache.value;
}

export async function runnerMode(): Promise<"seccomp" | "rlimit"> {
  return (await hasHardenedRunner()) ? "seccomp" : "rlimit";
}

/** Runs the student's code once on custom input. No verdict, the output is shown back. */
export async function runCustom(params: {
  language: Language;
  code: string;
  input: string;
  timeLimitMs: number;
  memoryMb: number;
}): Promise<{ verdict: Verdict; stdout: string; stderr: string; runtimeMs: number; compileOutput?: string; messageAr?: string }> {
  const { language, code, input, timeLimitMs, memoryMb } = params;
  if (!code.trim()) return { verdict: "CE", stdout: "", stderr: "", runtimeMs: 0 };
  if (executionPaused()) return { verdict: "CE", stdout: "", stderr: EXECUTION_PAUSED_AR, runtimeMs: 0 };
  const hardened = await hasHardenedRunner();
  if (!hardened && !unhardenedAllowed()) return { verdict: "CE", stdout: "", stderr: EXECUTION_PAUSED_AR, runtimeMs: 0 };
  const dir = await mkdtemp(path.join(tmpdir(), "jc-run-"));
  // The launcher drops root before it execs the program, so the throwaway
  // directory has to be usable by the unprivileged user that runs the code.
  await chmod(dir, 0o777).catch(() => undefined);
  try {
    const built = await compileSource(language, code, dir);
    if (built.error) {
      if (built.error.output === COMPILER_UNAVAILABLE) {
        return { verdict: "CE", stdout: "", stderr: "", runtimeMs: 0, messageAr: COMPILER_UNAVAILABLE_AR };
      }
      const message = compileMessage(built.error.output, dir);
      return { verdict: "CE", stdout: "", stderr: "", runtimeMs: 0, compileOutput: message.text, messageAr: message.detailAr };
    }
    const execPath = built.execPath as string;
    const effectiveMemory = effectiveMemoryMb(language, memoryMb);
    const { command, args } = buildInvocation(language, execPath, effectiveMemory, timeLimitMs, hardened);
    const result = await spawnCollect(command, args, { cwd: dir, input, timeoutMs: timeLimitMs });
    const verdict: Verdict = result.timedOut
      ? "TLE"
      : result.overflow
        ? "OLE"
        : result.code !== 0
          ? "RTE"
          : "AC";
    const messageAr =
      verdict === "RTE"
        ? runtimeMessage(result.stderr, language, dir).detailAr
        : verdict === "TLE"
          ? limitMessage("TLE", 1, timeLimitMs)
          : verdict === "OLE"
            ? limitMessage("OLE", 1, timeLimitMs)
            : "";
    return {
      verdict,
      stdout: result.stdout.slice(0, 20_000),
      stderr: sanitizeTechnical(result.stderr, dir).slice(0, 4000),
      runtimeMs: result.timeMs,
      messageAr,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** The languages this image can actually run, probed fresh. */
export async function availableLanguages(): Promise<Language[]> {
  const probe = async (cmd: string, args: string[]) => {
    const res = await spawnCollect(cmd, args, { cwd: tmpdir(), input: "", timeoutMs: 5000 });
    return res.code === 0;
  };
  const checks = await Promise.all([
    probe("python3", ["--version"]),
    probe("g++", ["--version"]),
    probe("gcc", ["--version"]),
    probe("javac", ["-version"]),
    probe("node", ["--version"]),
  ]);
  const all: Language[] = ["python", "cpp", "c", "java", "js"];
  return all.filter((_, index) => checks[index]);
}
