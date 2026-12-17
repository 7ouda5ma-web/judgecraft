"use client";

import { useEffect, useRef, useState } from "react";

interface MenuState {
  x: number;
  y: number;
  text: string;
}

/**
 * Problem statement with a translate control.
 *
 * The statement arrives as rendered HTML from the server. Selecting part of it
 * offers copy and translate on the selection; the toolbar button translates the
 * whole statement into the other language and can switch back to the original.
 */
export default function StatementText({ html, lang }: { html: string; lang: "ar" | "en" }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [translated, setTranslated] = useState<{ text: string; engine: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const target = lang === "ar" ? "en" : "ar";

  useEffect(() => {
    function onMouseUp(event: MouseEvent) {
      const container = containerRef.current;
      if (!container) return;
      if (!container.contains(event.target as Node)) {
        setMenu(null);
        return;
      }
      const selection = window.getSelection();
      const text = selection?.toString().trim() ?? "";
      if (!text || text.length < 2 || text.length > 800) {
        setMenu(null);
        return;
      }
      const rect = selection?.getRangeAt(0).getBoundingClientRect();
      if (!rect) return;
      setMenu({ x: rect.left + rect.width / 2, y: rect.bottom + window.scrollY + 6, text });
      setCopied(false);
    }
    function onScroll() {
      setMenu(null);
    }
    document.addEventListener("mouseup", onMouseUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  async function ask(text: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, target }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { text: string; engine: string };
      setTranslated(data);
    } catch {
      setError("الترجمة مش متاحة دلوقتي. جرّب تاني.");
    } finally {
      setBusy(false);
      setMenu(null);
    }
  }

  async function translateWhole() {
    const container = containerRef.current;
    if (!container) return;
    const text = (container.innerText || "").trim().slice(0, 3500);
    if (!text) return;
    await ask(text);
  }

  async function copySelection() {
    if (!menu) return;
    try {
      await navigator.clipboard.writeText(menu.text);
      setCopied(true);
      setTimeout(() => setMenu(null), 500);
    } catch {
      setError("النسخ محتاج إذن من المتصفح.");
      setMenu(null);
    }
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-sm btn-ghost" onClick={translateWhole} disabled={busy}>
          {busy ? "بيترجم..." : translated ? "أعد الترجمة" : lang === "ar" ? "ترجم للإنجليزي" : "ترجم للعربي"}
        </button>
        {translated ? (
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setTranslated(null)}>
            إخفاء الترجمة
          </button>
        ) : null}
      </div>

      <div ref={containerRef} dangerouslySetInnerHTML={{ __html: html }} />

      {translated ? (
        <div className="card stack" style={{ gap: 6, background: "rgba(var(--gold-rgb, 212 175 55), 0.06)" }}>
          <div className="row">
            <span className="small muted">الترجمة</span>
            <span className="spacer" />
            <span className="tiny muted">{translated.engine}</span>
          </div>
          <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.9 }}>{translated.text}</p>
        </div>
      ) : null}

      {error ? <p className="small" style={{ color: "var(--danger, #c0392b)", margin: 0 }}>{error}</p> : null}

      {menu ? (
        <div
          role="menu"
          style={{
            position: "absolute",
            left: Math.max(8, menu.x - 70),
            top: menu.y,
            zIndex: 40,
            display: "flex",
            gap: 6,
            padding: "6px 8px",
            borderRadius: 10,
            border: "1px solid var(--line)",
            background: "var(--card, #fff)",
            boxShadow: "0 6px 20px rgba(0,0,0,0.18)",
          }}
        >
          <button type="button" className="btn btn-sm btn-ghost" onClick={copySelection}>
            {copied ? "تم النسخ" : "نسخ"}
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => ask(menu.text)} disabled={busy}>
            ترجمة
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              window.dispatchEvent(new CustomEvent("jc:assistant-ask", { detail: { text: menu.text } }));
              setMenu(null);
            }}
          >
            اسأل المساعد
          </button>
        </div>
      ) : null}
    </div>
  );
}
