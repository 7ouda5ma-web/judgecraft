"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Signing out asks first: a small popover with "أيوه اخرج" and "لأ، رجّعني".
 * Escape or a click outside cancels, and the button sits apart from the tabs
 * that get pressed all day so it cannot be hit by accident.
 */
export default function LogoutButton({ variant = "panel" }: { variant?: "panel" | "header" }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onClick = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [open]);

  const signOut = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/";
    }
  };

  const triggerClass = variant === "panel" ? "admin-tab admin-tab-quit" : "btn btn-sm btn-ghost";

  return (
    <span ref={boxRef} className={`logout-wrap${variant === "panel" ? " logout-wrap-panel" : ""}`}>
      <button
        type="button"
        className={triggerClass}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        تسجيل خروج
      </button>
      {open ? (
        <div className="logout-pop" role="dialog" aria-modal="false" aria-labelledby="logout-pop-title">
          <p id="logout-pop-title" className="small" style={{ margin: 0 }}>
            متأكد إنك عايز تسجل خروج؟
          </p>
          <div className="row" style={{ gap: 6, marginTop: 8 }}>
            <button type="button" className="btn btn-sm btn-gold" onClick={signOut} disabled={busy}>
              {busy ? "بيخرج…" : "أيوه اخرج"}
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen(false)}>
              لأ، رجّعني
            </button>
          </div>
        </div>
      ) : null}
    </span>
  );
}
