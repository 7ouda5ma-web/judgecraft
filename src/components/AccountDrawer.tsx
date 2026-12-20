"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * The account drawer: it slides in from the side, the way a settings panel does
 * on a phone. The person's name sits at the top with their role under it, the
 * way out sits right under the name, and the rest is one list of places.
 */
const LINKS = [
  { href: "/comments", label: "كومنتاتي", hint: "كل اللي كتبته على المسائل والدروس" },
  { href: "/ideas", label: "أفكار", hint: "اقتراحات للطلاب، ولكتابة فكرتك" },
  { href: "/guide", label: "شرح المنصة", hint: "إيه اللي تعمله من أول ما تدخل" },
  { href: "/boxes", label: "المواد المنهجية", hint: "المسارات مرتبة من الأساسيات" },
  { href: "/exams", label: "الامتحانات", hint: "امتحان قصير بعد كل درس" },
];

export default function AccountDrawer({
  name,
  role,
  signedIn,
}: {
  name: string;
  role: "owner" | "student" | "guest";
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // The header sits inside a blurred bar, and a fixed panel inside one is
  // positioned against that bar: the drawer is rendered on the body instead.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/";
    }
  }

  const roleLabel = role === "owner" ? "صاحب المنصة" : role === "student" ? "طالب" : "زائر";

  return (
    <>
      <button
        type="button"
        className="icon-btn"
        aria-label="حسابي والقائمة"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="8" r="3.6" />
          <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
        </svg>
      </button>

      {open && mounted
        ? createPortal(
        <div className="drawer-backdrop" onClick={() => setOpen(false)}>
          <aside
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-label="حسابي"
            ref={panelRef}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="drawer-head">
              <div className="drawer-avatar" aria-hidden="true">
                {name.trim().charAt(0) || "؟"}
              </div>
              <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                <strong className="drawer-name">{name.trim() || "زائر"}</strong>
                <span className="tiny muted">{roleLabel}</span>
              </div>
              <span className="spacer" />
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen(false)} aria-label="إغلاق">
                ✕
              </button>
            </div>

            {signedIn ? (
              <button type="button" className="drawer-signout" onClick={signOut} disabled={busy}>
                <span>{busy ? "بيخرج…" : "تسجيل خروج"}</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h9" />
                </svg>
              </button>
            ) : (
              <Link href="/ops-7f21c9/signin" className="drawer-signout" onClick={() => setOpen(false)}>
                <span>تسجيل دخول</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M14 8l4 4-4 4M9 12h9" />
                </svg>
              </Link>
            )}

            <nav className="drawer-list" aria-label="أقسام الحساب">
              {LINKS.map((item) => (
                <Link key={item.href} href={item.href} className="drawer-item" onClick={() => setOpen(false)}>
                  <span className="drawer-item-text">
                    <span className="drawer-item-label">{item.label}</span>
                    <span className="tiny muted">{item.hint}</span>
                  </span>
                  <span className="drawer-chevron" aria-hidden="true">
                    ‹
                  </span>
                </Link>
              ))}
            </nav>
          </aside>
        </div>,
        document.body,
      )
        : null}
    </>
  );
}
