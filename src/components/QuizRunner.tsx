"use client";

import { useMemo, useState } from "react";

export interface QuizQuestion {
  idx: number;
  type: string;
  prompt: string;
  options: string[];
}

/** One question this student already answered, read back from the server. */
export interface SavedAnswer {
  idx: number;
  given: number | string;
  correct: boolean;
}

interface GradeResult {
  idx: number;
  correct: boolean;
  given: number | string | null;
  expected: number | string | null;
  explanation: string;
}

interface Grade {
  correct: number;
  total: number;
  score: number;
  passPct: number;
  passed: boolean;
  results: GradeResult[];
}

export default function QuizRunner({
  materialId,
  questions,
  passPct,
  saved = [],
}: {
  materialId: number;
  questions: QuizQuestion[];
  passPct: number;
  saved?: SavedAnswer[];
}) {
  // The answers the server already holds for this student are the starting
  // point: a question they solved is shown solved the moment the page opens,
  // on this device or any other.
  const savedByIndex = useMemo(() => new Map(saved.map((item) => [item.idx, item])), [saved]);
  const [answers, setAnswers] = useState<Record<number, number | string>>(() => {
    const initial: Record<number, number | string> = {};
    for (const item of saved) initial[item.idx] = item.given;
    return initial;
  });
  const [grade, setGrade] = useState<Grade | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const answered = questions.filter((question) => {
    const value = answers[question.idx];
    return typeof value === "string" ? value.trim().length > 0 : typeof value === "number";
  }).length;

  const solvedCount = questions.filter((question) => {
    const result = grade?.results.find((item) => item.idx === question.idx);
    if (result) return result.correct;
    return savedByIndex.get(question.idx)?.correct === true;
  }).length;

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/materials/${materialId}/quiz`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setGrade((await response.json()) as Grade);
    } catch {
      setError("تعذر تصحيح الاختبار دلوقتي. جرّب تاني بعد شوية.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setAnswers({});
    setGrade(null);
    setError("");
  }

  const resultFor = (idx: number) => grade?.results.find((item) => item.idx === idx);

  return (
    <section className="stack" style={{ gap: 14 }} aria-label="اختبار">
      {grade ? (
        <div
          className="card stack"
          style={{ gap: 6, borderColor: grade.passed ? "var(--ok, #2f9e6f)" : "var(--danger, #c0392b)" }}
        >
          <strong>
            نتيجتك: {grade.correct} من {grade.total} ({grade.score}%)
          </strong>
          <span className="small muted">
            {grade.passed ? "ناجح" : "مش ناجح"} — النجاح بيحتاج {grade.passPct}%
          </span>
        </div>
      ) : solvedCount > 0 ? (
        <div className="card stack" style={{ gap: 6 }}>
          <strong>
            إجاباتك محفوظة على حسابك: {solvedCount} من {questions.length} صح
          </strong>
          <span className="small muted">الأسئلة اللي حليتها صح متعلّمة تحت، وتقدر تعيد المحاولة في أي وقت.</span>
        </div>
      ) : null}

      {questions.map((question, index) => {
        const result = resultFor(question.idx);
        const prior = savedByIndex.get(question.idx);
        const solved = result ? result.correct : prior?.correct === true;
        return (
          <fieldset
            key={question.idx}
            className="card stack"
            style={{ gap: 8, border: 0, margin: 0, outline: solved ? "1px solid var(--ok, #2f9e6f)" : undefined }}
          >
            <legend className="small muted">
              سؤال {index + 1}
              {solved ? <span className="chip chip-easy tiny" style={{ marginInlineStart: 8 }}>✓ محلولة</span> : null}
            </legend>
            <p style={{ margin: 0, fontWeight: 600 }}>{question.prompt}</p>
            {question.options.length === 0 ? (
              <input
                className="input"
                type="text"
                dir="ltr"
                placeholder="اكتب الإجابة"
                value={typeof answers[question.idx] === "string" ? (answers[question.idx] as string) : ""}
                disabled={Boolean(grade) || busy}
                onChange={(event) => setAnswers((prev) => ({ ...prev, [question.idx]: event.target.value }))}
                style={{ maxWidth: 320 }}
              />
            ) : null}
            <div className="stack" style={{ gap: 6 }}>
              {question.options.map((option, optionIndex) => {
                const chosen = answers[question.idx] === optionIndex;
                const isKey = result?.expected === optionIndex;
                const isWrongPick = result ? result.given === optionIndex && !result.correct : false;
                return (
                  <label
                    key={optionIndex}
                    className="row small"
                    style={{
                      gap: 8,
                      cursor: grade ? "default" : "pointer",
                      color: isKey ? "var(--ok, #2f9e6f)" : isWrongPick ? "var(--danger, #c0392b)" : undefined,
                    }}
                  >
                    <input
                      type="radio"
                      name={`q-${question.idx}`}
                      value={optionIndex}
                      checked={chosen}
                      disabled={Boolean(grade) || busy}
                      onChange={() => setAnswers((prev) => ({ ...prev, [question.idx]: optionIndex }))}
                    />
                    <span>{option}</span>
                  </label>
                );
              })}
            </div>
            {result?.explanation ? <p className="small muted" style={{ margin: 0 }}>{result.explanation}</p> : null}
          </fieldset>
        );
      })}

      {error ? <p className="small" style={{ color: "var(--danger, #c0392b)", margin: 0 }}>{error}</p> : null}

      <div className="row" style={{ gap: 10 }}>
        {grade ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            إعادة المحاولة
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-gold btn-sm"
            onClick={submit}
            disabled={busy || answered < questions.length}
          >
            {busy ? "بيتصحّح..." : `صحّح الاختبار (${answered}/${questions.length})`}
          </button>
        )}
      </div>
    </section>
  );
}
