"use client";

import { useState } from "react";

interface Props {
  materialId: number;
  initialDone: boolean;
  signedIn: boolean;
}

/**
 * «خلصت» — saves the lesson as finished on the server. A signed-in student's
 * mark lives on the account and follows them to any device; a visitor's mark is
 * kept too and moves onto the account when they sign up.
 */
export default function MaterialDone({ materialId, initialDone, signedIn }: Props) {
  const [done, setDone] = useState(initialDone);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function toggle() {
    setBusy(true);
    setNote("");
    try {
      const response = await fetch(`/api/materials/${materialId}/done`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ undo: done }),
      });
      if (!response.ok) {
        setNote("مقدرناش نحفظ، جرّب تاني.");
        return;
      }
      const data = (await response.json()) as { done?: boolean; saved?: boolean };
      setDone(Boolean(data.done));
      setNote(
        data.done
          ? data.saved === false || !signedIn
            ? "اتحفظت هنا ✓ — سجّل دخولك وتنقل معاك على أي جهاز."
            : "اتحفظت على حسابك ✓"
          : "",
      );
    } catch {
      setNote("مقدرناش نحفظ، جرّب تاني.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="row" style={{ gap: 10, flexWrap: "wrap", alignItems: "center" }}>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        className={done ? "btn btn-ghost btn-sm" : "btn btn-gold btn-sm"}
        aria-pressed={done}
      >
        {busy ? "بيتحفظ…" : done ? "خلصتها ✓ (اضغط للتراجع)" : "خلصت الدرس ده"}
      </button>
      {note ? <span className="tiny muted">{note}</span> : null}
    </div>
  );
}
