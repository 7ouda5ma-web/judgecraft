"use client";

import { useEffect, useState } from "react";

/**
 * Two graded hints on a problem: the first gives the direction, the second gets
 * closer to the approach. Neither carries code or the answer. The second level
 * opens only after the first, and the opened level is kept for this browser
 * session so walking back to the problem does not start from zero.
 */
export default function HintPanel({
  slug,
  ar,
  en,
}: {
  slug: string;
  ar: [string, string];
  en: [string, string];
}) {
  const [level, setLevel] = useState(0);
  const [english, setEnglish] = useState(false);

  useEffect(() => {
    try {
      setEnglish(window.localStorage.getItem("jc_lang") === "en");
      const saved = Number(window.sessionStorage.getItem(`jc_hint:${slug}`) ?? "0");
      if (saved === 1 || saved === 2) setLevel(saved);
    } catch {
      /* storage can be unavailable */
    }
  }, [slug]);

  const open = (next: number) => {
    setLevel(next);
    try {
      window.sessionStorage.setItem(`jc_hint:${slug}`, String(next));
    } catch {
      /* the hint still shows for this page */
    }
  };

  const texts = english ? en : ar;
  if (!texts[0]) return null;

  const shown = level === 2 && texts[1] ? texts[1] : level >= 1 ? texts[0] : "";

  return (
    <div className="hint-box" data-no-translate>
      <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span className="hint-title">{english ? "Stuck? Take a hint" : "واقف؟ خد تلميح"}</span>
        <span className="spacer" />
        <button
          type="button"
          className="btn btn-sm"
          data-on={level >= 1}
          onClick={() => open(1)}
          aria-expanded={level >= 1}
        >
          {english ? "Hint 1 — the idea" : "تلميح ١ — الفكرة"}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          disabled={level < 1 || !texts[1]}
          onClick={() => open(2)}
          aria-expanded={level === 2}
        >
          {english ? "Hint 2 — closer" : "تلميح ٢ — أقرب للخطوة"}
        </button>
      </div>
      {level >= 1 ? (
        <p className="hint-text" dir={english ? "ltr" : "rtl"}>
          {shown}
        </p>
      ) : (
        <p className="tiny muted" style={{ margin: "8px 0 0" }}>
          {english
            ? "Two levels, no code and no answer: the point is that you get there yourself."
            : "درجتين، من غير كود ومن غير الإجابة: الهدف إنك توصل بنفسك."}
        </p>
      )}
      {level === 1 && texts[1] ? (
        <p className="tiny muted" style={{ margin: "6px 0 0" }}>
          {english ? "Still stuck? Open the second level." : "لسه واقف؟ افتح الدرجة التانية."}
        </p>
      ) : null}
    </div>
  );
}
