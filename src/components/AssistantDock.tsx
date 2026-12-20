"use client";

import { useEffect, useRef, useState } from "react";
import { renderMarkdown } from "@/lib/markdown";

interface Turn {
  role: "user" | "assistant";
  content: string;
}

/**
 * One floating helper: one button, one panel, one shape.
 *
 * The panel is the same whether the student opened it from the button or from
 * the statement's selection menu, and it never turns into a different box when
 * it is closed and opened again.
 */
const SHORTCUTS = [
  { href: "/problems", label: "بنك المسائل" },
  { href: "/boxes", label: "المواد" },
  { href: "/exams", label: "الامتحانات" },
  { href: "/weakness", label: "خريطة أخطائي" },
  { href: "/contests", label: "المسابقات" },
];

export default function AssistantDock() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<string | null>(null);

  // The conversation survives a refresh: it is the student's own thread, kept on
  // this browser only, and nothing is sent anywhere until they ask again.
  const STORE = "jc_assistant_turns";
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORE);
      if (!saved) return;
      const parsed = JSON.parse(saved) as Turn[];
      if (Array.isArray(parsed)) {
        setTurns(parsed.filter((turn) => turn && typeof turn.content === "string").slice(-20));
      }
    } catch {
      /* a private window can refuse storage */
    }
  }, []);
  useEffect(() => {
    try {
      if (turns.length === 0) window.localStorage.removeItem(STORE);
      else window.localStorage.setItem(STORE, JSON.stringify(turns.slice(-20)));
    } catch {
      /* ignore */
    }
  }, [turns]);

  // The statement's selection menu hands text over through this event.
  useEffect(() => {
    function onAsk(event: Event) {
      const detail = (event as CustomEvent<{ text?: string }>).detail;
      const text = detail?.text?.trim();
      if (!text) return;
      setOpen(true);
      setDraft(text);
      pending.current = text;
    }
    window.addEventListener("jc:assistant-ask", onAsk);
    return () => window.removeEventListener("jc:assistant-ask", onAsk);
  }, []);

  // A panel stays open until it is dismissed on purpose: the ✕ button, a click
  // outside the dock, Escape, or the trigger button again.
  const dockRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (!target || !dockRef.current) return;
      if (dockRef.current.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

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
        body: JSON.stringify({
          question,
          history,
          page: window.location.pathname,
          lang: document.documentElement.lang || "en",
          ...(() => {
            const store = window as unknown as {
              jcWorkspace?: { slug: string; language: string; code: string; verdict: string };
            };
            const workspace = store.jcWorkspace;
            if (!workspace) return {};
            return { code: workspace.code, language: workspace.language, verdict: workspace.verdict };
          })(),
        }),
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
    <div className="dock" ref={dockRef}>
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
              <>
                <div className="bubble bubble-coach">
                  اسأل عن فكرة، أو اطلب مراجعة كود قصير. ولو محتاج تفهم غلطة إرسال، افتح «سقراط» جوه صفحة المسألة.
                </div>
                <div className="dock-shortcuts">
                  {SHORTCUTS.map((item) => (
                    <a key={item.href} href={item.href} className="filter-chip">
                      {item.label}
                    </a>
                  ))}
                </div>
              </>
            ) : null}
            {turns.map((turn, index) => (
              <div
                key={index}
                className={`bubble ${turn.role === "assistant" ? "bubble-coach" : "bubble-user"}`}
                /* The model answers in Markdown; the renderer escapes first, so
                   ### and ** read as formatting instead of raw characters. */
                dangerouslySetInnerHTML={{ __html: renderMarkdown(turn.content) }}
              />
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
