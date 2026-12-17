"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Signing out is a deliberate act, so the button asks first in a real dialog:
 * a centred modal over a dimmed page with "أيوه اخرج" and "لأ، رجّعني".
 * The dialog traps nothing it does not own, closes on Escape or a click on the
 * backdrop, and starts with the safe answer focused so a stray Enter keeps the
 * session. It lives inside the admin panel only; the public header has no
 * sign-out at all.
 */
export default function LogoutButton() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const focus = window.setTimeout(() => cancelRef.current?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(focus);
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

  return (
    <>
      <button
        type="button"
        className="admin-tab admin-tab-quit"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        تسجيل خروج
      </button>
      {open ? (
        <div className="logout-backdrop" onClick={() => setOpen(false)}>
          <div
            className="logout-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <p id="logout-dialog-title" className="logout-dialog-title">
              تسجيل الخروج؟
            </p>
            <p className="small muted" style={{ margin: "6px 0 0" }}>
              هتخرج من حسابك وترجع للصفحة الرئيسية. تقدر تدخل تاني في أي وقت.
            </p>
            <div className="row" style={{ gap: 8, marginTop: 14, justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-sm btn-ghost" ref={cancelRef} onClick={() => setOpen(false)}>
                لأ، رجّعني
              </button>
              <button type="button" className="btn btn-sm btn-gold" onClick={signOut} disabled={busy}>
                {busy ? "بيخرج…" : "أيوه اخرج"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
