"use client";

import { useState } from "react";

interface Props {
  materialId: number;
  initialDone: boolean;
  signedIn: boolean;
}

/** «خلصت» — saves the lesson as finished on the account, so it follows the student to any device. */
export default function MaterialDone({ materialId, initialDone, signedIn }: Props) {
  const [done, setDone] = useState(initialDone);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function toggle() {
    if (!signedIn) {
      setNote("سجّل دخولك الأول عشان تقدّمك يتحفظ على حسابك.");
      return;
    }
    setBusy(true);
    setNote("");
    try {
      const response = await fetch(`/api/materials/${materialId}/done`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ undo: done }),
      });
      if (!response.ok) {
        setNote(response.status === 401 ? "سجّل دخولك الأول عشان تقدّمك يتحفظ على حسابك." : "مقدرناش نحفظ، جرّب تاني.");
        return;
      }
      const data = (await response.json()) as { done?: boolean };
      setDone(Boolean(data.done));
      setNote(data.done ? "اتحفظت على حسابك ✓" : "");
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
