"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
/** Kept in step with lib/comments.ts; the server enforces the real limit. */
const COMMENT_MAX = 600;

/** The box a signed-in student writes in. Guests get a sign-in note instead. */
export default function CommentForm({ kind, target }: { kind: string; target: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, target, body: text }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "مش قادرين نحفظ الكومنت دلوقتي.");
        return;
      }
      setBody("");
      router.refresh();
    } catch {
      setError("مش قادرين نوصل للسيرفر. جرّب تاني.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <textarea
        className="input"
        style={{ minHeight: 78, resize: "vertical", fontFamily: "inherit" }}
        value={body}
        maxLength={COMMENT_MAX}
        onChange={(event) => setBody(event.target.value)}
        placeholder="اكتب كومنتك…"
        aria-label="كومنتك"
      />
      <div className="row" style={{ gap: 8 }}>
        <span className="tiny muted">
          {body.trim().length}/{COMMENT_MAX}
        </span>
        <span className="spacer" />
        <button className="btn btn-gold btn-sm" type="button" onClick={send} disabled={busy || body.trim().length < 2}>
          {busy ? "بيحفظ…" : "أضف الكومنت"}
        </button>
      </div>
      {error ? <div className="alert">{error}</div> : null}
    </div>
  );
}
