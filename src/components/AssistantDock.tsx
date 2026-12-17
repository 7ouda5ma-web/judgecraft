"use client";

import { useState } from "react";

interface Turn {
  role: "user" | "assistant";
  content: string;
}

/** The floating helper from the original platform: one button, one panel. */
export default function AssistantDock() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const question = draft.trim();
    if (!question || busy) return;
    setBusy(true);
    setError(null);
    const history = turns.map((turn) => ({ role: turn.role, content: turn.content }));
    setTurns((current) => [...current, { role: "user", content: question }]);
    setDraft("");
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, history }),
      });
      const data = (await response.json()) as { reply?: string; error?: string };
      if (!response.ok || !data.reply) {
        setError(data.error ?? "المساعد غير متاح الآن.");
        return;
      }
      setTurns((current) => [...current, { role: "assistant", content: data.reply as string }]);
    } catch {
      setError("تعذّر الوصول إلى المساعد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dock">
      {open ? (
        <div className="dock-panel">
          <div className="row">
            <strong className="gold small">المساعد</strong>
            <span className="spacer" />
            <button className="btn btn-sm btn-ghost" type="button" onClick={() => setOpen(false)} aria-label="إغلاق">
              ✕
            </button>
          </div>
          <div className="dock-log">
            {turns.length === 0 ? (
              <div className="bubble bubble-coach">اسأل عن فكرة، أو اطلب مراجعة كود قصير.</div>
            ) : null}
            {turns.map((turn, index) => (
              <div key={index} className={`bubble ${turn.role === "assistant" ? "bubble-coach" : "bubble-user"}`}>
                {turn.content}
              </div>
            ))}
            {busy ? (
              <div className="bubble bubble-coach">
                <span className="spin" /> يفكّر…
              </div>
            ) : null}
          </div>
          {error ? <div className="alert">{error}</div> : null}
          <div className="coach-input">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="سؤالك…"
              aria-label="سؤالك للمساعد"
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
            />
            <button className="btn btn-gold" type="button" onClick={send} disabled={busy || draft.trim().length === 0}>
              إرسال
            </button>
          </div>
        </div>
      ) : null}
      <button className="dock-btn" type="button" onClick={() => setOpen((value) => !value)} aria-label="المساعد">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M12 3a7 7 0 0 1 7 7c0 2.2-1 3.6-2.4 4.7-.9.7-1.6 1.3-1.6 2.3H9c0-1-.7-1.6-1.6-2.3C6 13.6 5 12.2 5 10a7 7 0 0 1 7-7z" />
          <path d="M9.5 20h5" />
        </svg>
        <span>المساعد</span>
      </button>
    </div>
  );
}
