"use client";

import { useState } from "react";

/** Asks the site's translate endpoint for the Arabic reading of a material body. */
export default function TranslateBlock({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [translation, setTranslation] = useState("");
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setState("busy");
    setError(null);
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: text.slice(0, 4000), target: "ar" }),
      });
      const data = (await response.json()) as { text?: string; error?: string };
      if (!response.ok || !data.text) {
        setError(data.error ?? "تعذّرت الترجمة الآن.");
        setState("idle");
        return;
      }
      setTranslation(data.text);
      setState("done");
    } catch {
      setError("تعذّر الاتصال.");
      setState("idle");
    }
  };

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-sm btn-ghost" onClick={run} disabled={state === "busy"}>
          {state === "busy" ? "بيترجم…" : "الترجمة العربية"}
        </button>
        {error ? <span className="tiny" style={{ color: "var(--danger)" }}>{error}</span> : null}
      </div>
      {state === "done" ? <div className="card tiny" style={{ whiteSpace: "pre-wrap", lineHeight: 1.9 }}>{translation}</div> : null}
    </div>
  );
}
