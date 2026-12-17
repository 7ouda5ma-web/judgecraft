"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * The public header shows no name and no sign-out button: just one small icon.
 * Opening it gives the panel (for an admin) and a sign-out that asks first.
 */
export default function AccountMenu({ isOwner }: { isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setConfirming(false);
      }
    };
    const onClick = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setConfirming(false);
      }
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

  return (
    <span ref={boxRef} className="account-menu">
      <button
        type="button"
        className="icon-btn"
        aria-label="الحساب"
        title="الحساب"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="8" r="3.6" />
          <path d="M4.5 20c1.4-3.6 4-5.2 7.5-5.2s6.1 1.6 7.5 5.2" />
        </svg>
      </button>
      {open ? (
        <div className="account-panel" role="menu">
          {isOwner ? (
            <Link href="/ops-7f21c9" role="menuitem" className="account-item" onClick={() => setOpen(false)}>
              لوحة التحكم
            </Link>
          ) : null}
          {confirming ? (
            <div className="stack" style={{ gap: 6, padding: "6px 4px" }}>
              <span className="tiny muted">متأكد إنك عايز تسجل خروج؟</span>
              <div className="row" style={{ gap: 6 }}>
                <button type="button" className="btn btn-sm btn-gold" onClick={signOut} disabled={busy}>
                  {busy ? "…" : "أيوه اخرج"}
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirming(false)}>
                  لأ
                </button>
              </div>
            </div>
          ) : (
            <button type="button" role="menuitem" className="account-item" onClick={() => setConfirming(true)}>
              تسجيل خروج
            </button>
          )}
        </div>
      ) : null}
    </span>
  );
}
