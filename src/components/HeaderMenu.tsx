"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * The phone header: a menu button that opens the same navigation the wide
 * header shows inline. Kept client-side so the panel opens without a round trip.
 */
export default function HeaderMenu({ items }: { items: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="header-menu">
      <button
        type="button"
        className="icon-btn"
        aria-expanded={open}
        aria-label="القائمة"
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {open ? (
        <div className="header-menu-panel" role="menu">
          {items.map((item) => (
            <Link key={item.href} href={item.href} role="menuitem" onClick={() => setOpen(false)}>
              {item.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
