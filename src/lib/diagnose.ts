import { askModel } from "@/lib/socrates";

/**
 * Turns a failed submission into a short, actionable diagnosis.
 *
 * The model sees the problem, the verdict and the failing test, and answers with
 * one category and one sentence the student can act on. It is told never to give
 * the fix itself, the same rule the coach follows. When no provider answers, a
 * canned diagnosis for the verdict is stored instead, so the weakness map always
 * has something to show.
 */

const CATEGORIES = [
  "off_by_one",
  "overflow",
  "complexity",
  "edge_case",
  "wrong_output",
  "runtime_error",
  "compile_error",
  "other",
] as const;

export type MistakeCategory = (typeof CATEGORIES)[number];

const CANNED: Record<string, { category: MistakeCategory; diagnosis: string }> = {
  WA: { category: "wrong_output", diagnosis: "المخرج مختلف عن المتوقع في اختبار من الاختبارات. راجع شكل الطباعة والمسافات وأسطر الإخراج." },
  TLE: { category: "complexity", diagnosis: "الكود بطيء على المدخلات الكبيرة. احسب عدد العمليات مقابل حدود المسألة وفكّر في تحسين التعقيد." },
  RTE: { category: "runtime_error", diagnosis: "الكود وقع أثناء التشغيل. راجع الفهرسة خارج الحدود والقسمة على صفر والمدخلات الفارغة." },
  CE: { category: "compile_error", diagnosis: "الكود لم يُترجم. راجع رسالة المترجم: نوع متغير، أو نقطة فاصلة، أو مكتبة ناقصة." },
  OLE: { category: "wrong_output", diagnosis: "المخرج أكبر من المسموح. تأكد إنك بتطبع الإجابة المطلوبة فقط." },
};

export const CATEGORY_LABEL_AR: Record<string, string> = {
  off_by_one: "حدود وفهارس",
  overflow: "تجاوز سعة الأعداد",
  complexity: "تعقيد الوقت",
  edge_case: "حالة حدّية",
  wrong_output: "شكل المخرج",
  runtime_error: "خطأ وقت التشغيل",
  compile_error: "خطأ في الترجمة",
  other: "غير مصنّف",
};

/**
 * The reflection step: the student says in their own words what went wrong, and
 * the model turns that sentence into one category from the same list the judge
 * uses, so the weakness map can count it beside the automatic diagnoses.
 *
 * The model classifies the student's explanation, it does not grade the code:
 * the verdict is already known. It answers with a category, a one-line reading
 * of what the student said, and the next thing to try. No code, no fix.
 */
const REFLECT_SYSTEM = `أنت مدرّب مسابقات برمجية.
هيوصلك حكم إرسال فاشل، وشرح الطالب بكلامه هو عن اللي حصل.
مهمتك: تصنّف شرحه في فئة واحدة من القائمة، وتقول له سطر واحد يوضّح هل تشخيصه صح، وإيه أول حاجة يراجعها.
ممنوع تمامًا: كود، أو إصلاح جاهز، أو أسماء متغيرات من كوده، أو أرقام سطور، أو الحل.
اكتب بالشكل ده بالظبط: الفئة ثم نقطتين ثم جملة واحدة بالعربي المصري (٢٥ كلمة كحد أقصى).
الفئات المسموحة فقط: off_by_one أو overflow أو complexity أو edge_case أو wrong_output أو runtime_error أو compile_error أو other`;

export interface Reflection {
  category: MistakeCategory;
  diagnosis: string;
  source: "model" | "fallback";
}

export async function classifyReflection(input: {
  title: string;
  statement: string;
  verdict: string;
  note: string;
}): Promise<Reflection> {
  const fallback = CANNED[input.verdict] ?? {
    category: "other" as MistakeCategory,
    diagnosis: "شكرًا إنك كتبت اللي حصل. راجع شروط المسألة والاختبارات الصغيرة قبل المحاولة الجاية.",
  };
  const prompt = [
    `المسألة: ${input.title}`,
    `نص المسألة (مختصر): ${input.statement.replace(/\s+/g, " ").slice(0, 600)}`,
    `الحكم: ${input.verdict}`,
    `كلام الطالب: ${input.note.replace(/\s+/g, " ").slice(0, 600)}`,
  ].join("\n");

  const { text } = await askModel([{ role: "user", content: `${REFLECT_SYSTEM}\n\n---\n${prompt}` }], 90);
  if (!text) return { ...fallback, source: "fallback" };

  const cleaned = text.replace(/\s+/g, " ").trim().slice(0, 240);
  const match = cleaned.match(/^\s*([a-z_]+)\s*[:：]\s*(.+)$/i);
  if (match && CATEGORIES.includes(match[1].toLowerCase() as MistakeCategory)) {
    return { category: match[1].toLowerCase() as MistakeCategory, diagnosis: match[2].trim(), source: "model" };
  }
  return { category: fallback.category, diagnosis: cleaned, source: "model" };
}

const SYSTEM = `أنت مصحّح مسابقات برمجية.
هتوصلك مسألة، وحكم على إرسال، واختبار فشل فيه.
اكتب سطر واحد بالعربي المصري (٢٥ كلمة كحد أقصى) يقول للطالب إيه نوع الخطأ وإيه اللي يراجعه.
ممنوع تمامًا: كود، أو إصلاح جاهز، أو أسماء متغيرات من كوده، أو أرقام سطور، أو الحل.
ابدأ بفئة الخطأ من هذه القائمة فقط ثم نقطتين ثم الجملة:
off_by_one أو overflow أو complexity أو edge_case أو wrong_output أو runtime_error أو compile_error أو other`;

export interface Diagnosis {
  category: MistakeCategory;
  diagnosis: string;
  source: "model" | "fallback";
}

export async function diagnoseMistake(input: {
  title: string;
  statement: string;
  verdict: string;
  failedInput?: string;
  expected?: string;
}): Promise<Diagnosis> {
  const fallback = CANNED[input.verdict] ?? { category: "other" as MistakeCategory, diagnosis: "محاولة غير مقبولة. راجع شروط المسألة والاختبارات الصغيرة." };
  const trim = (value: string | undefined, max: number) => (value ?? "").slice(0, max);

  const prompt = [
    `المسألة: ${input.title}`,
    `نص المسألة (مختصر): ${trim(input.statement.replace(/\s+/g, " "), 700)}`,
    `الحكم: ${input.verdict}`,
    input.failedInput ? `مدخل الاختبار اللي فشل (مختصر): ${trim(input.failedInput, 300)}` : "",
    input.expected ? `المخرج المتوقع (مختصر): ${trim(input.expected, 200)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const { text } = await askModel([{ role: "user", content: `${SYSTEM}\n\n---\n${prompt}` }], 90);

  if (!text) return { ...fallback, source: "fallback" };

  const cleaned = text.replace(/\s+/g, " ").trim().slice(0, 220);
  const match = cleaned.match(/^\s*([a-z_]+)\s*[:：]\s*(.+)$/i);
  if (match) {
    const category = CATEGORIES.includes(match[1].toLowerCase() as MistakeCategory)
      ? (match[1].toLowerCase() as MistakeCategory)
      : fallback.category;
    return { category, diagnosis: match[2].trim(), source: "model" };
  }
  return { category: fallback.category, diagnosis: cleaned, source: "model" };
}
