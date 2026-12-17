"use client";

import { useEffect, useState } from "react";

type Mode = "auto" | "light" | "dark";
const KEY = "jc_view";

/** Per-visitor appearance: theme mode and brightness, stored in localStorage only. */
export default function ViewControls() {
  const [mode, setMode] = useState<Mode>("auto");
  const [brightness, setBrightness] = useState(100);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as { mode?: Mode; brightness?: number };
      if (saved.mode) setMode(saved.mode);
      if (typeof saved.brightness === "number") setBrightness(saved.brightness);
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = mode === "auto" ? "" : mode;
    root.style.filter = brightness === 100 ? "" : `brightness(${brightness}%)`;
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ mode, brightness }));
    } catch {
      /* storage can be unavailable */
    }
  }, [mode, brightness]);

  return (
    <div className="view-controls">
      <button
        type="button"
        className="btn btn-sm btn-ghost"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="السطوع والمظهر"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" />
        </svg>
        السطوع
      </button>
      {open ? (
        <div className="view-panel">
          <div className="row" style={{ gap: 6 }}>
            {(["auto", "light", "dark"] as Mode[]).map((item) => (
              <button
                key={item}
                type="button"
                className="filter-chip"
                data-on={mode === item}
                onClick={() => setMode(item)}
              >
                {item === "auto" ? "زي المنصة" : item === "light" ? "فاتح" : "داكن"}
              </button>
            ))}
          </div>
          <label className="tiny muted" htmlFor="jc-brightness">
            السطوع {brightness}%
          </label>
          <input
            id="jc-brightness"
            type="range"
            min={60}
            max={130}
            value={brightness}
            onChange={(event) => setBrightness(Number(event.target.value))}
          />
        </div>
      ) : null}
    </div>
  );
}
