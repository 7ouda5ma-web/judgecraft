import type { Language } from "./judge";

/**
 * The judge speaks Arabic.
 *
 * A verdict is read by a student, not by whoever built the runner: no absolute
 * paths, no sandbox names, no raw stack traces. Every message here says what
 * happened, where, and what to look at next.
 */

const SOURCE_FILES = /(main\.(?:cpp|c|py|js)|Main\.java)/;
const FILE_LINE = /(main\.(?:cpp|c|py|js)|Main\.java):(\d+)(?::(\d+))?/;

/** Nothing a student sees may name a server path or the sandbox behind it. */
export function sanitizeTechnical(raw: string, dir?: string): string {
  let text = raw || "";
  if (dir) text = text.split(`${dir}/`).join("").split(dir).join("");
  // Absolute paths of every shape the toolchains print.
  text = text.replace(/(?:\/(?:tmp|usr|home|var|opt|root|proc|etc)\/[^\s:'"]*)/g, "");
  text = text.replace(/\/?(main\.(?:cpp|c|py|js)|Main\.java)/g, "$1");
  // Words that describe our machine, not the student's mistake.
  text = text.replace(/\b(jcrun|seccomp|rlimit|docker|container|namespace|SIGKILL|SIGSEGV|core dumped)\b/gi, "");
  // Stack frames and runtime trailers name our machine, not the student's bug.
  text = text
    .split("\n")
    .filter((line) => !/^\s*at\s/.test(line) && !/^Node\.js v[\d.]+/.test(line.trim()) && !/node:internal/.test(line))
    .join("\n");
  text = text.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n");
  return text.trim().slice(0, 1200);
}

const COMPILE_HINTS: { re: RegExp; ar: string }[] = [
  { re: /expected[^\n]{0,20};|';' expected/i, ar: "ناقص فاصلة منقوطة (;) في آخر السطر" },
  { re: /expected declaration|expected expression|expected primary-expression|expected identifier/i, ar: "السطر ناقصه جزء من التعبير" },
  { re: /was not declared|undeclared|unknown identifier|cannot find symbol|does not exist in the current context|NameError/i, ar: "اسم مستخدم قبل ما تعرّفه، أو مكتوب غلط" },
  { re: /no matching function|cannot be overloaded|too few arguments|too many arguments|incompatible argument/i, ar: "استدعاء دالة بعدد أو نوع مختلف عن تعريفها" },
  { re: /invalid conversion|incompatible types|cannot convert|type mismatch/i, ar: "نوع البيانات مش متوافق مع العملية" },
  { re: /expected ['‘’]?\)|expected ['‘’]?\}|expected unqualified-id|unclosed|reached end of file|missing '\}'/i, ar: "قوس أو بلوك مش مقفول" },
  { re: /redefinition|already defined|duplicate/i, ar: "نفس الاسم معرّف أكتر من مرة" },
  { re: /no return statement|missing return|control reaches end of non-void/i, ar: "دالة المفروض ترجّع قيمة ومفيش return" },
  { re: /does not name a type|unknown type name/i, ar: "نوع بيانات غير معروف" },
  { re: /lvalue required|assignment of read-only|read-only variable/i, ar: "محاولة تعديل قيمة ثابتة" },
  { re: /cannot find module|cannot find package|module not found/i, ar: "مكتبة مستخدمة من غير تعريف أو مش موجودة" },
  { re: /IndentationError|unexpected indent/i, ar: "إزاحة (مسافات) غلط في أول السطر" },
  { re: /SyntaxError/i, ar: "خطأ في كتابة السطر" },
  { re: /array size|negative size/i, ar: "حجم المصفوفة غير صالح" },
];

export interface CompileMessage {
  detailAr: string;
  text: string;
}

/** The compiler's own line, turned into one Arabic sentence a student can act on. */
export function compileMessage(raw: string, dir?: string): CompileMessage {
  const text = sanitizeTechnical(raw, dir);
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const errorLine = lines.find((line) => /error|خطأ|SyntaxError|Exception/i.test(line)) ?? lines[0] ?? "";
  const where = FILE_LINE.exec(errorLine) ?? FILE_LINE.exec(text);
  const hint = COMPILE_HINTS.find((item) => item.re.test(text));
  const place = where ? `السطر ${where[2]}${where[3] ? ` (عمود ${where[3]})` : ""} في ${where[1]}` : "";
  const summary = [hint?.ar ?? "فيه خطأ في كتابة الكود منع الترجمة", place].filter(Boolean).join(" — ");
  return {
    detailAr: `الكود ما اترجمش: ${summary}. صحّح السطر ده وأعد الإرسال.`,
    text: text.slice(0, 900),
  };
}

const RUNTIME_HINTS: { re: RegExp; ar: string; advice: string }[] = [
  {
    re: /ZeroDivisionError|division by zero|divide by zero|Floating point exception|ArithmeticException/i,
    ar: "قسمة على صفر",
    advice: "اتأكد إن المقام مش صفر قبل القسمة.",
  },
  {
    re: /IndexError|IndexOutOfBounds|out_of_range|out of bounds|list index out of range/i,
    ar: "فهرس بره حدود المصفوفة",
    advice: "الفهرس لازم يكون من 0 لـ n-1.",
  },
  {
    re: /NullPointerException|Cannot read propert|Cannot read properties|'NoneType' object|NoneType.*subscriptable|is null/i,
    ar: "استخدام قيمة فاضية",
    advice: "اتأكد إن القيمة متعرّفة ومش null قبل ما تستخدمها.",
  },
  {
    re: /Segmentation fault|SIGSEGV|Bus error|stack smashing|double free/i,
    ar: "الوصول لموضع غير مسموح في الذاكرة",
    advice: "غالبًا فهرس سالب أو أكبر من حجم المصفوفة، أو مصفوفة مش متعرّفة بحجم كفاية.",
  },
  {
    re: /MemoryError|bad_alloc|OutOfMemoryError|Cannot allocate memory|heap out of memory|memory limit/i,
    ar: "الذاكرة عدّت الحد المسموح",
    advice: "صغّر حجم المصفوفات أو امسح اللي مش محتاجه.",
  },
  {
    re: /RecursionError|StackOverflowError|Maximum call stack size exceeded|stack overflow/i,
    ar: "استدعاء متكرر مش بيقف",
    advice: "اتأكد إن فيه شرط خروج (base case) بيوقف الاستدعاء.",
  },
  {
    re: /TypeError|ValueError|invalid literal|not supported between/i,
    ar: "نوع البيانات أو القيمة مش زي ما الكود متوقع",
    advice: "اتأكد من نوع القيمة اللي بتقراها ومن صيغتها قبل ما تحسب عليها.",
  },
  {
    re: /NameError|ReferenceError|is not defined/i,
    ar: "اسم مستخدم من غير تعريف",
    advice: "عرّف المتغيّر أو الدالة قبل استخدامها.",
  },
  {
    re: /SyntaxError|IndentationError/i,
    ar: "خطأ في كتابة السطر",
    advice: "راجع الأقواس والمسافات في أول السطر.",
  },
  {
    re: /Could not find or load main class|ClassNotFoundException/i,
    ar: "ملف البرنامج مش اتكوّن",
    advice: "اتأكد إن اسم الكلاس Main والملف اسمه Main.java.",
  },
];

export interface RuntimeMessage {
  detailAr: string;
  /** The one line of the runtime's own output worth showing, already cleaned. */
  text: string;
}

/** What stopped the program, in Arabic, from the runtime's own words. */
export function runtimeMessage(raw: string, language: Language, dir?: string): RuntimeMessage {
  const cleaned = sanitizeTechnical(raw, dir);
  const match = RUNTIME_HINTS.find((item) => item.re.test(raw));
  const where = /line (\d+)/i.exec(raw) ?? /:(\d+):\d+/.exec(raw);
  const place = where ? ` في السطر ${where[1]}` : "";
  const kind = match?.ar ?? "خطأ مش واضح في التشغيل";
  const advice = match?.advice ?? "راجع آخر خطوة في كودك قبل الوقوف وشوف القيم وقتها.";
  // The student's own print/echo lines are useful; the traceback is not.
  const ownLines = cleaned
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !/^(Traceback|File "|at )/.test(line) && !/^[A-Za-z]+Error:?/.test(line));
  return {
    detailAr: `الكود وقف أثناء التشغيل: ${kind}${place}. ${advice}`,
    text: (ownLines.slice(-4).join("\n") || cleaned).slice(0, 600),
  };
}

/** The Arabic sentence for a run that hit one of the limits. */
export function limitMessage(verdict: "TLE" | "OLE", testIndex: number, timeLimitMs: number): string {
  if (verdict === "TLE") {
    return `الكود أخد وقت أطول من الحد (${timeLimitMs} م.ث) في الاختبار رقم ${testIndex}. غالبًا فيه حلقة بتلف أكتر من اللازم أو تعقيد أعلى من المطلوب.`;
  }
  return `الكود طبع مخرج أكبر من المسموح في الاختبار رقم ${testIndex}. اطبع الناتج النهائي بس بدل ما تطبع كل خطوة.`;
}

/** A wrong answer, with the example the student can compare against. */
export function wrongAnswerMessage(
  testIndex: number,
  expected?: string,
  actual?: string,
): string {
  const base = `الإجابة غلط في الاختبار رقم ${testIndex}.`;
  if (expected === undefined || actual === undefined) return base;
  const trim = (value: string) => {
    const oneLine = value.replace(/\s+/g, " ").trim();
    return oneLine.length > 60 ? `${oneLine.slice(0, 60)}…` : oneLine;
  };
  return `${base} المتوقع: ${trim(expected)} — اللي طلع من كودك: ${trim(actual)}.`;
}

/** Only the file the student wrote is ever named. */
export function sourceFileName(language: Language): string {
  if (language === "java") return "Main.java";
  if (language === "python") return "main.py";
  if (language === "js") return "main.js";
  if (language === "c") return "main.c";
  return "main.cpp";
}

export function isSourceFile(name: string): boolean {
  return SOURCE_FILES.test(name);
}
