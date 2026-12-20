"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import CodeEditor from "@/components/CodeEditor";
import { renderMarkdown } from "@/lib/markdown";

export type Language = "python" | "cpp" | "c" | "java" | "js";

export interface SampleTest {
  idx: number;
  input: string;
  expected: string;
}

export interface SubmissionResult {
  id: string | null;
  verdict: string;
  passed: number;
  total: number;
  runtimeMs: number;
  failedIdx: number | null;
  detailAr: string;
  compileOutput?: string;
  tests: { idx: number; verdict: string; runtimeMs: number }[];
}

const VERDICT_LABEL: Record<string, string> = {
  AC: "مقبول",
  WA: "إجابة خطأ",
  TLE: "تجاوز الوقت",
  RTE: "خطأ وقت التشغيل",
  CE: "خطأ في الترجمة",
  OLE: "مخرج أكبر من المسموح",
  IE: "خطأ داخلي",
  PENDING: "جارٍ التصحيح",
};

interface Props {
  slug: string;
  titleAr: string;
  starterPy: string;
  starterCpp: string;
  starterC: string;
  starterJava: string;
  starterJs?: string;
  samples: SampleTest[];
  timeLimitMs: number;
  memoryLimitMb: number;
  testCount: number;
  /** A short "how do I write a solution" panel, shown above the editor. */
  guide?: React.ReactNode;
}

const STORAGE_PREFIX = "jc_code_";

export default function Workspace(props: Props) {
  const { slug, titleAr, starterPy, starterCpp, starterC, starterJava, starterJs, samples, timeLimitMs, memoryLimitMb, testCount } = props;
  // JavaScript has no per-problem starter stored yet; the generic one reads input the
  // same way the other starters do, so a first run is never a blank editor.
  const jsStarter =
    starterJs && starterJs.trim().length > 0
      ? starterJs
      : "const lines = require('node:fs').readFileSync(0, 'utf8').trim().split('\\n');\nconst nums = lines[1].split(' ').map(Number);\nconsole.log(nums.reduce((a, b) => a + b, 0));\n";
  const STARTERS: Record<Language, string> = { python: starterPy, cpp: starterCpp, c: starterC, java: starterJava, js: jsStarter };
  const [language, setLanguage] = useState<Language>("python");
  const [code, setCode] = useState(starterPy);
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [busy, setBusy] = useState<"submit" | "run" | null>(null);
  // The runner has a short queue: after a moment of waiting the button says
  // so, and a busy platform reads as "wait your turn" instead of a frozen page.
  const [waiting, setWaiting] = useState(false);

  // The floating helper can only talk about the code if it can see it: the
  // editor publishes what it holds, and nothing leaves the browser until the
  // student asks the helper a question.
  useEffect(() => {
    const store = window as unknown as { jcWorkspace?: { slug: string; language: string; code: string; verdict: string } };
    store.jcWorkspace = { slug, language, code, verdict: (result as { verdict?: string } | null)?.verdict ?? "" };
  }, [slug, language, code, result]);
  const [error, setError] = useState<string | null>(null);
  // The custom input starts empty on purpose: what runs is exactly what the
  // student typed, never the example from the statement.
  const [customInput, setCustomInput] = useState("");
  const [runOutput, setRunOutput] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(`${STORAGE_PREFIX}${slug}_${language}`);
    setCode(saved && saved.trim().length > 0 ? saved : STARTERS[language]);
  }, [slug, language, starterPy, starterCpp, starterC, starterJava, starterJs]);

  const updateCode = useCallback(
    (value: string) => {
      setCode(value);
      try {
        window.localStorage.setItem(`${STORAGE_PREFIX}${slug}_${language}`, value);
      } catch {
        /* storage can be unavailable in private mode */
      }
    },
    [slug, language],
  );

  const submit = useCallback(async () => {
    setBusy("submit");
    setWaiting(false);
    setError(null);
    setRunOutput(null);
    const waitTimer = window.setTimeout(() => setWaiting(true), 2500);
    try {
      const response = await fetch(`/api/problems/${slug}/submit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ language, code }),
      });
      window.clearTimeout(waitTimer);
      setWaiting(false);
      const data = (await response.json()) as SubmissionResult & { error?: string; retryAfter?: number };
      if (!response.ok) {
        setError(
          data.error ??
            (response.status === 429
              ? `المصحّح مشغول أو تجاوزت الحد. أعد المحاولة بعد ${data.retryAfter ?? 20} ثانية.`
              : "تعذّر إرسال الحل."),
        );
        setResult(null);
        return;
      }
      setResult(data);
    } catch {
      setError("تعذّر الوصول إلى الخادم. تحقّق من الاتصال وأعد المحاولة.");
    } finally {
      window.clearTimeout(waitTimer);
      setWaiting(false);
      setBusy(null);
    }
  }, [slug, language, code, customInput]);

  const run = useCallback(async () => {
    // Nothing runs on an empty box: the example in the statement is documentation.
    if (!customInput.trim()) {
      setError("اكتب المدخل في خانة «تشغيل بمدخل خاص» الأول، وبعدها شغّل.");
      setRunOutput(null);
      return;
    }
    setBusy("run");
    setError(null);
    setRunOutput(null);
    try {
      const response = await fetch(`/api/problems/${slug}/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ language, code, input: customInput }),
      });
      const data = (await response.json()) as {
        stdout?: string;
        stderr?: string;
        verdict?: string;
        error?: string;
        runtimeMs?: number;
      };
      if (!response.ok) {
        setError(data.error ?? "تعذّر تشغيل الكود.");
        return;
      }
      setRunOutput(
        [
          data.verdict ? `الحالة: ${VERDICT_LABEL[data.verdict] ?? data.verdict}` : "",
          data.runtimeMs !== undefined ? `الزمن: ${data.runtimeMs} م.ث` : "",
          "— المخرج —",
          data.stdout?.trimEnd() ?? "",
          data.stderr ? `— الأخطاء —\n${data.stderr.trimEnd()}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      );
    } catch {
      setError("تعذّر الوصول إلى الخادم.");
    } finally {
      setBusy(null);
    }
  }, [slug, language, code, customInput]);

  const verdictClass = result ? `verdict-${result.verdict}` : "";
  const progress = useMemo(() => (result ? Math.round((result.passed / Math.max(1, result.total)) * 100) : 0), [result]);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <section className="card stack" style={{ gap: 12 }}>
        {props.guide ?? null}
        <div className="editor-head">
          <div className="seg" role="tablist" aria-label="لغة البرمجة">
            <button type="button" data-on={language === "python"} onClick={() => setLanguage("python")}>
              Python 3
            </button>
            <button type="button" data-on={language === "cpp"} onClick={() => setLanguage("cpp")}>
              C++ 17
            </button>
            <button type="button" data-on={language === "c"} onClick={() => setLanguage("c")}>
              C 17
            </button>
            <button type="button" data-on={language === "java"} onClick={() => setLanguage("java")}>
              Java
            </button>
            <button type="button" data-on={language === "js"} onClick={() => setLanguage("js")}>
              JavaScript
            </button>
          </div>
          <span className="spacer" />
          <span className="chip tiny">حد {timeLimitMs} م.ث</span>
          <span className="chip tiny">{memoryLimitMb} ميجابايت</span>
          <span className="chip tiny">{testCount} اختبار</span>
        </div>

        <CodeEditor
          value={code}
          onChange={updateCode}
          language={language}
          rows={16}
          ariaLabel={`محرر الكود لمسألة ${titleAr}`}
        />

        <div className="row">
          <button className="btn btn-gold" type="button" onClick={submit} disabled={busy !== null}>
            {busy === "submit" ? <span className="spin" /> : null}
            {busy === "submit" ? (waiting ? "في الطابور… دورك قريب" : "جارٍ التصحيح…") : "إرسال الحل"}
          </button>
          <button className="btn" type="button" onClick={run} disabled={busy !== null}>
            {busy === "run" ? <span className="spin" /> : null}
            تشغيل بمدخل خاص
          </button>
          <span className="spacer" />
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            onClick={() => updateCode(STARTERS[language])}
          >
            إعادة الكود الأصلي
          </button>
        </div>

        {error ? <div className="alert">{error}</div> : null}

        <div className="result-slot">
        {result ? (
          <div className={`card verdict ${verdictClass}`} style={{ padding: 14, background: "rgb(6 11 19 / 0.6)" }}>
            <div className="verdict-head">
              <span className="verdict-badge">{VERDICT_LABEL[result.verdict] ?? result.verdict}</span>
              <span className="small">
                {result.passed} / {result.total} اختبار
              </span>
              <span className="small muted">{result.runtimeMs} م.ث</span>
              {result.failedIdx !== null ? (
                <span className="small muted">أول اختبار فاشل: {result.failedIdx + 1}</span>
              ) : null}
            </div>
            <p className="small" style={{ margin: 0 }}>
              {result.detailAr}
            </p>
            {result.compileOutput ? (
              <pre
                aria-label="تفاصيل تقنية"
                className="mono"
                style={{
                  margin: 0,
                  padding: 10,
                  borderRadius: 10,
                  background: "rgb(0 0 0 / 0.35)",
                  overflowX: "auto",
                  fontSize: 12.5,
                  whiteSpace: "pre-wrap",
                }}
              >
                {result.compileOutput}
              </pre>
            ) : null}
            <div className="test-list">
              {result.tests.map((test) => (
                <span key={test.idx} className="test-line">
                  <span className={`dot ${test.verdict === "AC" ? "dot-ok" : "dot-bad"}`} />
                  اختبار {test.idx + 1}: {VERDICT_LABEL[test.verdict] ?? test.verdict} · {test.runtimeMs} م.ث
                </span>
              ))}
            </div>
            {result.verdict === "AC" ? (
              <div className="tiny muted">تقدّم {progress}% — جرّب مسألة أخرى بنفس الموضوع.</div>
            ) : null}
          </div>
        ) : (
          <div className="result-hint">النتيجة والاختبارات هتظهر هنا بعد الإرسال.</div>
        )}
        </div>

        <details>
          <summary className="small muted" style={{ cursor: "pointer" }}>
            تشغيل بمدخل خاص
          </summary>
          <div className="stack" style={{ gap: 8, marginTop: 8 }}>
            <textarea
              className="code-area"
              style={{ minHeight: 90, fontSize: 13 }}
              value={customInput}
              onChange={(event) => setCustomInput(event.target.value)}
              dir="ltr"
              aria-label="مدخل مخصص"
            />
            {runOutput ? (
              <pre
                className="mono"
                style={{
                  margin: 0,
                  padding: 10,
                  borderRadius: 10,
                  background: "rgb(0 0 0 / 0.35)",
                  overflowX: "auto",
                  fontSize: 12.5,
                  whiteSpace: "pre-wrap",
                  maxHeight: 260,
                }}
              >
                {runOutput}
              </pre>
            ) : null}
          </div>
        </details>
      </section>

      {result && result.id && result.verdict !== "AC" ? (
        <ReflectionCard slug={slug} submissionId={result.id} verdict={result.verdict} />
      ) : null}

      <CoachPanel slug={slug} submissionId={result?.id ?? null} verdict={result?.verdict ?? null} />
    </div>
  );
}

const CATEGORY_LABEL: Record<string, string> = {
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
 * After a failed attempt the student explains what went wrong, and the model
 * classifies that explanation. The classification is stored on the mistake and
 * is what the weakness map counts.
 */
function ReflectionCard({ slug, submissionId, verdict }: { slug: string; submissionId: string; verdict: string }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ category: string; diagnosis: string } | null>(null);

  useEffect(() => {
    setNote("");
    setDone(null);
    setError(null);
  }, [submissionId]);

  const send = useCallback(async () => {
    if (busy) return;
    const text = note.trim();
    if (text.length < 12) {
      setError("اكتب سطرين عن اللي حصل في محاولتك.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/problems/${slug}/reflect`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ submissionId, note: text }),
      });
      const data = (await response.json()) as { category?: string; diagnosis?: string; error?: string };
      if (!response.ok || !data.category) {
        setError(data.error ?? "تعذّر تصنيف الشرح. أعد المحاولة.");
        return;
      }
      setDone({ category: data.category, diagnosis: data.diagnosis ?? "" });
    } catch {
      setError("تعذّر الاتصال. تحقق من الشبكة وأعد المحاولة.");
    } finally {
      setBusy(false);
    }
  }, [busy, note, slug, submissionId]);

  return (
    <section className="card stack" style={{ gap: 10, padding: 14 }}>
      <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
        <h2 className="h3" style={{ margin: 0 }}>
          إيه اللي حصل في محاولتك؟
        </h2>
        <span className="spacer" />
        <span className="chip tiny">{VERDICT_LABEL[verdict] ?? verdict}</span>
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>
        اشرح بكلامك إيه اللي ظننت إن الكود بيعمله وإيه اللي حصل فعلًا. الشرح ده هو اللي بيتصنّف ويظهر في
        خريطة أخطائك.
      </p>
      <textarea
        className="code-area"
        style={{ minHeight: 78, fontSize: 13.5 }}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="مثال: توقعت إن الحلقة بتقف عند آخر عنصر، بس المخرج طلع فيه عنصر زيادة."
        aria-label="اشرح خطأك"
        maxLength={800}
        disabled={busy || done !== null}
      />
      {error ? <p className="tiny" style={{ margin: 0, color: "var(--danger)" }}>{error}</p> : null}
      {done ? (
        <div className="stack" style={{ gap: 6 }}>
          <div className="row small" style={{ gap: 8, flexWrap: "wrap" }}>
            <span className="chip chip-gold tiny">نوع الخطأ: {CATEGORY_LABEL[done.category] ?? done.category}</span>
          </div>
          <p className="small" style={{ margin: 0 }}>
            {done.diagnosis}
          </p>
          <p className="tiny muted" style={{ margin: 0 }}>
            اتسجل في خريطة أخطائك. شوفها في «خريطة أخطائي».
          </p>
        </div>
      ) : (
        <div className="row">
          <button type="button" className="btn btn-gold btn-sm" onClick={send} disabled={busy}>
            {busy ? "بيصنّف…" : "صنّف غلطي"}
          </button>
        </div>
      )}
    </section>
  );
}

interface CoachMessage {
  role: "user" | "coach";
  content: string;
  mode?: string;
}

function CoachPanel({ slug, submissionId, verdict }: { slug: string; submissionId: string | null; verdict: string | null }) {
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<string | null>(null);

  useEffect(() => {
    setMessages([]);
    setMode(null);
  }, [submissionId]);

  const send = useCallback(async () => {
    const question = draft.trim();
    if (!question || busy) return;
    setBusy(true);
    setError(null);
    const history = messages.map((message) => ({
      role: message.role === "coach" ? ("assistant" as const) : ("user" as const),
      content: message.content,
    }));
    setMessages((current) => [...current, { role: "user", content: question }]);
    setDraft("");
    try {
      const response = await fetch("/api/socrates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, submissionId, question, history }),
      });
      const data = (await response.json()) as { reply?: string; mode?: string; error?: string };
      if (!response.ok || !data.reply) {
        setError(data.error ?? "سقراط غير متاح الآن. جرّب بعد قليل.");
        return;
      }
      setMode(data.mode ?? null);
      setMessages((current) => [...current, { role: "coach", content: data.reply as string, mode: data.mode }]);
    } catch {
      setError("تعذّر الوصول إلى سقراط.");
    } finally {
      setBusy(false);
    }
  }, [draft, busy, messages, slug, submissionId]);

  return (
    <section className="card coach">
      <div className="row">
        <h2 className="h3 gold">سقراط</h2>
        <span className="chip tiny">لا يعطيك الحل</span>
        <span className="spacer" />
        {mode ? <span className="tiny muted">{mode === "model" ? "نموذج حقيقي" : "وضع احتياطي"}</span> : null}
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        {verdict
          ? `آخر نتيجة: ${VERDICT_LABEL[verdict] ?? verdict}. اسأل سقراط عن خطئك، وسيوجّهك بسؤال واحد.`
          : "أرسل حلك أولًا، ثم اسأل سقراط عن خطئك."}
      </p>

      <div className="coach-log">
        {messages.length === 0 ? (
          <div className="bubble bubble-coach">
            ابدأ بسؤالك: أين تظن أن كودك قد يخطئ في هذه المسألة؟
          </div>
        ) : null}
        {messages.map((message, index) => (
          <div
            key={index}
            className={`bubble ${message.role === "coach" ? "bubble-coach" : "bubble-user"}`}
            /* Socrates answers in Markdown; render it so ### and ** are formatting. */
            dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }}
          />
        ))}
        {busy ? (
          <div className="bubble bubble-coach">
            <span className="spin" /> سقراط يفكّر…
          </div>
        ) : null}
      </div>

      {error ? <div className="alert">{error}</div> : null}

      <div className="coach-input">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="اكتب سؤالك لسقراط…"
          aria-label="سؤالك لسقراط"
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send();
            }
          }}
        />
        <button className="btn btn-gold" type="button" onClick={send} disabled={busy || draft.trim().length === 0}>
          اسأل
        </button>
      </div>
    </section>
  );
}
