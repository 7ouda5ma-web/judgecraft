"use client";

import { useState } from "react";
import VideoFacade from "./VideoFacade";

/**
 * A lesson video that marks its lesson done by itself.
 *
 * Watching to the end is the same signal as pressing «خلصت الدرس», so the next
 * lesson opens without the student having to press anything. The manual button
 * on the page stays as a fallback for a browser that blocks the player.
 */
export default function AutoDoneVideo({
  id,
  title,
  materialId,
  initialDone,
}: {
  id: string;
  title: string;
  materialId: number;
  initialDone: boolean;
}) {
  const [done, setDone] = useState(initialDone);
  const [note, setNote] = useState("");

  async function markDone() {
    if (done) return;
    try {
      const response = await fetch(`/api/materials/${materialId}/done`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ undo: false }),
      });
      if (!response.ok) return;
      setDone(true);
      setNote("خلصت الفيديو، والدرس اتعلّم «خلصتها» واللي بعده اتفتح.");
    } catch {
      /* the manual button still works */
    }
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <VideoFacade id={id} title={title} onEnded={markDone} />
      {note ? <p className="tiny muted" style={{ margin: 0 }}>{note}</p> : null}
      {done ? <span className="chip tiny chip-gold">خلصتها ✓</span> : null}
    </div>
  );
}
