"use client";

import { useEffect, useState } from "react";

interface Question {
  id: number;
  prompt: string;
  options: string[];
}

export default function DailyQuiz({ questions, signedIn }: { questions: Question[]; signedIn: boolean }) {
  const [streak, setStreak] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<number, { picked: string; correct: boolean; explanation: string }>>({});
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/daily/visit", { method: "POST" })
      .then((response) => response.json())
      .then((data: { streak?: number }) => setStreak(data.streak ?? 0))
      .catch(() => setStreak(0));
  }, []);

  const answer = async (questionId: number, picked: string) => {
    setBusy(questionId);
    try {
      const response = await fetch("/api/daily/answer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ questionId, answer: picked }),
      });
      const data = (await response.json()) as { correct?: boolean; explanation?: string };
      setAnswers((previous) => ({
        ...previous,
        [questionId]: { picked, correct: Boolean(data.correct), explanation: data.explanation ?? "" },
      }));
    } finally {
      setBusy(null);
    }
  };

  const answered = Object.keys(answers).length;
  const correct = Object.values(answers).filter((item) => item.correct).length;

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="card row" style={{ gap: 10, flexWrap: "wrap" }}>
        <span className="chip chip-gold">🔥 {streak === null ? "…" : streak} يوم متواصل</span>
        <span className="chip tiny">
          {answered}/{questions.length} جاوبت · {correct} صح
        </span>
        {!signedIn ? <span className="tiny muted">سجّل دخولك عشان الـstreak يتحفظ</span> : null}
      </div>

      {questions.map((question, index) => {
        const state = answers[question.id];
        return (
          <div key={question.id} className="card stack" style={{ gap: 8 }}>
            <p className="small" style={{ margin: 0, fontWeight: 700 }}>
              {index + 1}. {question.prompt}
            </p>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              {question.options.map((option) => {
                const picked = state?.picked === option;
                return (
                  <button
                    key={option}
                    type="button"
                    className={`btn btn-sm${state ? (picked && state.correct ? " btn-gold" : " btn-ghost") : ""}`}
                    disabled={Boolean(state) || busy === question.id}
                    onClick={() => answer(question.id, option)}
                    style={picked && state && !state.correct ? { borderColor: "#ff9b9b", color: "#ff9b9b" } : undefined}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            {state ? (
              <p className="small" style={{ margin: 0, color: state.correct ? "rgb(var(--ok-rgb))" : "#ff9b9b" }}>
                {state.correct ? "صح ✓" : "غلط ✗"} {state.explanation}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
