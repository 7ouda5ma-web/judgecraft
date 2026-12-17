"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Joining writes a participant row, then refreshes the page into the joined state. */
export default function JoinContest({ slug, joined }: { slug: string; joined: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (joined) return <span className="chip chip-gold tiny">أنت مشارك</span>;

  const join = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/contests/${slug}/join`, { method: "POST" });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "تعذّر الانضمام.");
        return;
      }
      router.refresh();
    } catch {
      setError("تعذّر الاتصال. أعد المحاولة.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="row" style={{ gap: 8 }}>
      <button type="button" className="btn btn-gold btn-sm" onClick={join} disabled={busy}>
        {busy ? "بيضمّ…" : "انضم للمسابقة"}
      </button>
      {error ? <span className="tiny" style={{ color: "var(--danger)" }}>{error}</span> : null}
    </span>
  );
}
