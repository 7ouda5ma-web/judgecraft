/**
 * Translation for problem statements and selected words.
 *
 * Three engines in order, as the old platform did it: Google's free public
 * endpoint, then MyMemory, then a small built-in glossary of programming terms
 * so a failure still gives something readable instead of an error. Results are
 * cached in-process; the cache is bounded so a long-running server cannot grow
 * without limit.
 */

import { getDb } from "./db";

const CACHE_LIMIT = 800;
const cache = new Map<string, string>();
const DB_KEY_LIMIT = 20_000;

const GLOSSARY: Record<string, string> = {
  array: "مصفوفة",
  arrays: "المصفوفات",
  integer: "عدد صحيح",
  integers: "أعداد صحيحة",
  string: "نص",
  strings: "النصوص",
  input: "المدخل",
  output: "المخرج",
  sum: "المجموع",
  print: "اطبع",
  given: "بمعلومية",
  queries: "استعلامات",
  query: "استعلام",
  tree: "شجرة",
  graph: "رسم بياني",
  edge: "حافة",
  edges: "حواف",
  vertex: "رأس",
  vertices: "رؤوس",
  path: "مسار",
  shortest: "أقصر",
  maximum: "أكبر",
  minimum: "أصغر",
  sample: "مثال",
  constraints: "الحدود",
  line: "سطر",
  lines: "أسطر",
  first: "الأول",
  second: "الثاني",
  each: "كل",
  number: "عدد",
  numbers: "أعداد",
  sorted: "مرتبة",
  sequence: "متتابعة",
  subsequence: "متتابعة جزئية",
  prefix: "مجموع بادئي",
  binary: "ثنائي",
  search: "بحث",
  dynamic: "ديناميكي",
  programming: "برمجة",
  memory: "الذاكرة",
  time: "الوقت",
  limit: "الحد",
  test: "اختبار",
  tests: "اختبارات",
  answer: "الإجابة",
  modulo: "باقي القسمة",
  digits: "أرقام",
  digit: "رقم",
  positive: "موجب",
  negative: "سالب",
  distinct: "مختلفة",
  element: "عنصر",
  elements: "عناصر",
  operations: "عمليات",
  operation: "عملية",
  update: "تحديث",
  range: "مدى",
  value: "قيمة",
  values: "قيم",
};

function cacheGet(key: string): string | undefined {
  const memory = cache.get(key);
  if (memory) return memory;
  // The in-process map is lost on every deploy, so finished translations also
  // live in SQLite: the second visitor to a page pays nothing.
  try {
    const row = getDb().prepare("SELECT out FROM translations WHERE key = ?").get(key) as { out: string } | undefined;
    if (row?.out) {
      cacheSet(key, row.out);
      return row.out;
    }
  } catch {
    /* a cache miss is never an error */
  }
  return undefined;
}

function cacheSet(key: string, value: string) {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
  try {
    const db = getDb();
    db.prepare("INSERT OR REPLACE INTO translations (key, out, at) VALUES (?, ?, ?)").run(
      key,
      value,
      Math.floor(Date.now() / 1000),
    );
    const total = db.prepare("SELECT COUNT(*) AS n FROM translations").get() as { n: number };
    if (total.n > DB_KEY_LIMIT) {
      db.prepare(
        "DELETE FROM translations WHERE key IN (SELECT key FROM translations ORDER BY at ASC LIMIT 2000)",
      ).run();
    }
  } catch {
    /* storing the cache is best effort */
  }
}

/**
 * The platform's own model provider (the one Socrates uses). Translation of
 * long prose goes here and nowhere else: a hand-written dictionary covers the
 * interface, and without a configured model the prose stays in Arabic rather
 * than turning into broken English.
 */
async function tryModel(text: string, target: string): Promise<string | null> {
  const key = (process.env.MODEL_API_KEY || "").trim();
  const base = (process.env.MODEL_BASE_URL || "").trim().replace(/\/+$/, "");
  const model = (process.env.MODEL_NAME || "").trim();
  if (!key || !base || !model) return null;
  const language = target === "en" ? "English" : "Arabic";
  try {
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 1600,
        messages: [
          {
            role: "system",
            content:
              `You translate into ${language}. Return only the translation, with no preamble, no quotes and no notes. ` +
              "Keep Markdown, code, numbers, variable names, URLs and inline math exactly as they are.",
          },
          { role: "user", content: text },
        ],
      }),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
    const out = data.choices?.[0]?.message?.content;
    if (typeof out !== "string") return null;
    const clean = out.trim().replace(/^["'`]+|["'`]+$/g, "");
    return clean || null;
  } catch {
    return null;
  }
}

async function tryGoogle(text: string, target: string): Promise<string | null> {
  try {
    const url =
      "https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl=auto" +
      `&tl=${encodeURIComponent(target)}&q=${encodeURIComponent(text)}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return null;
    const data = (await response.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    const parts = (data[0] as unknown[])
      .map((segment) => (Array.isArray(segment) && typeof segment[0] === "string" ? segment[0] : ""))
      .join("");
    return parts.trim() || null;
  } catch {
    return null;
  }
}

async function tryMyMemory(text: string, target: string): Promise<string | null> {
  try {
    const url =
      "https://api.mymemory.translated.net/get?q=" +
      `${encodeURIComponent(text.slice(0, 500))}&langpair=${target === "en" ? "ar|en" : "en|ar"}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return null;
    const data = (await response.json()) as { responseData?: { translatedText?: unknown } };
    const value = data.responseData?.translatedText;
    return typeof value === "string" && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

/** Word-by-word glossary pass: the last resort, and never an error. */
function glossary(text: string): string {
  return text.replace(/[A-Za-z][A-Za-z-]*/g, (word) => {
    const hit = GLOSSARY[word.toLowerCase()];
    return hit ?? word;
  });
}

export interface TranslationResult {
  text: string;
  engine: "cache" | "model" | "google" | "mymemory" | "glossary" | "none";
}

export async function translateText(raw: string, target = "ar"): Promise<TranslationResult> {
  const text = raw.replace(/\s+/g, " ").trim().slice(0, 4000);
  if (!text) return { text: "", engine: "glossary" };
  const key = `${target}:${text}`;
  const cached = cacheGet(key);
  if (cached) return { text: cached, engine: "cache" };

  const model = await tryModel(text, target);
  if (model) {
    cacheSet(key, model);
    return { text: model, engine: "model" };
  }
  // The public engines are only used when a deployment asks for them; the
  // default is to leave the prose alone rather than show broken English.
  if ((process.env.TRANSLATE_FALLBACK || "") !== "1") {
    return { text: "", engine: "none" };
  }
  const google = await tryGoogle(text, target);
  if (google) {
    cacheSet(key, google);
    return { text: google, engine: "google" };
  }
  const memory = await tryMyMemory(text, target);
  if (memory) {
    cacheSet(key, memory);
    return { text: memory, engine: "mymemory" };
  }
  const fallback = glossary(text);
  cacheSet(key, fallback);
  return { text: fallback, engine: "glossary" };
}

/**
 * Translates a page's strings in parallel instead of one after another: the
 * toggle has to feel instant, and a page is a few dozen short labels.
 */
/** One model call for a whole page's strings, numbered so the order survives. */
async function modelBatch(items: string[], target: string): Promise<string[] | null> {
  const key = (process.env.MODEL_API_KEY || "").trim();
  const base = (process.env.MODEL_BASE_URL || "").trim().replace(/\/+$/, "");
  const model = (process.env.MODEL_NAME || "").trim();
  if (!key || !base || !model || items.length === 0) return null;
  const language = target === "en" ? "English" : "Arabic";
  const numbered = items.map((item, index) => `${index + 1}. ${item.replace(/\n/g, " ")}`).join("\n");
  try {
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      // A slow provider must not hold the page hostage: nine seconds, then the
      // caller gets whatever the cache already had.
      signal: AbortSignal.timeout(9_000),
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 3000,
        messages: [
          {
            role: "system",
            content:
              `Translate each numbered line into ${language}. Keep the same numbering, exactly one output line per input line, ` +
              "no preamble and no notes. Keep code, numbers, variable names and URLs unchanged.",
          },
          { role: "user", content: numbered },
        ],
      }),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
    const text = data.choices?.[0]?.message?.content;
    if (typeof text !== "string") return null;
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    const out: string[] = [];
    for (const line of lines) {
      const match = line.match(/^(\d+)[.)]\s*(.*)$/);
      if (match) out[Number(match[1]) - 1] = match[2].trim();
    }
    if (out.filter(Boolean).length < Math.ceil(items.length * 0.7)) return null;
    return items.map((item, index) => out[index] ?? "");
  } catch {
    return null;
  }
}

export async function translateBatch(items: string[], target = "ar"): Promise<TranslationResult[]> {
  const list = items.slice(0, 120);
  const out: TranslationResult[] = new Array(list.length);

  const keyOf = (item: string) => `${target}:${item.replace(/\s+/g, " ").trim().slice(0, 4000)}`;
  const pending: number[] = [];
  list.forEach((item, index) => {
    const cached = cacheGet(keyOf(item));
    if (cached) out[index] = { text: cached, engine: "cache" };
    else pending.push(index);
  });
  if (pending.length > 1) {
    const asked = await modelBatch(pending.map((index) => list[index]), target);
    if (asked) {
      pending.forEach((index, position) => {
        const value = asked[position];
        if (!value) return;
        out[index] = { text: value, engine: "model" };
        cacheSet(keyOf(list[index]), value);
      });
    }
  }
  // Whatever the batch could not answer gets one bounded per-item pass: the
  // response always comes back inside the deadline, even if the provider is
  // crawling, and the client keeps whatever arrived.
  const deadline = Date.now() + 6_000;
  const queue = list.map((item, index) => ({ item, index })).filter((job) => !out[job.index]);
  const worker = async () => {
    for (;;) {
      const job = queue.shift();
      if (!job || Date.now() > deadline) return;
      out[job.index] = await translateText(job.item, target);
    }
  };
  await Promise.all(Array.from({ length: Math.min(12, queue.length) }, worker));
  return list.map((item, index) => out[index] ?? { text: "", engine: "none" });
}
