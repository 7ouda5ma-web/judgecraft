"use client";

import { useEffect, useRef, useState } from "react";
import { MODE_PALETTES, themeVars, type ThemeMode } from "@/lib/theme";

const VARIANTS = {
  light: MODE_PALETTES.light.map((entry) => ({ id: entry.id, name: entry.name_ar, vars: themeVars(entry.tokens) })),
  dark: MODE_PALETTES.dark.map((entry) => ({ id: entry.id, name: entry.name_ar, vars: themeVars(entry.tokens) })),
};

type Mode = "light" | "dark";
const KEY = "jc_view";

/** Per-visitor appearance: theme mode and brightness, stored in localStorage only. */
export default function ViewControls() {
  const [mode, setMode] = useState<Mode>("dark");
  const [variant, setVariant] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as { mode?: Mode; brightness?: number };
      // The server already picked the account's mode; this only fills in a
      // visitor who switched earlier in this browser.
      const server = document.documentElement.dataset.theme;
      if (saved.mode === "light" || saved.mode === "dark") setMode(saved.mode);
      else if (server === "light" || server === "dark") setMode(server);
      if (typeof saved.brightness === "number") setBrightness(saved.brightness);
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  const firstRun = useRef(true);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = mode;
    // The whole app reads these variables, so switching the mode or the palette
    // here restyles every page, card, input and panel at once.
    const list = VARIANTS[mode];
    const chosen = list[variant % list.length];
    for (const [key, value] of Object.entries(chosen.vars)) root.style.setProperty(key, value);
    root.style.filter = brightness === 100 ? "" : `brightness(${brightness}%)`;
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ mode, brightness }));
    } catch {
      /* storage can be unavailable */
    }
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    void fetch("/api/theme", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode, palette: VARIANTS[mode][variant % VARIANTS[mode].length].id }),
    }).catch(() => {
      /* the choice still holds for this browser */
    });
  }, [mode, brightness, variant]);

  return (
    <div className="view-controls">
      <button
        type="button"
        className="icon-btn"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="المظهر"
        title="السطوع"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" />
        </svg>
      </button>
      {open ? (
        <div className="view-panel">
          <div className="row" style={{ gap: 6 }}>
            {(["light", "dark"] as Mode[]).map((item) => (
              <button
                key={item}
                type="button"
                className="filter-chip"
                data-on={mode === item}
                onClick={() => {
                  // Pressing the mode you are already in walks to its next
                  // palette; pressing the other one switches mode.
                  if (mode === item) setVariant((current) => current + 1);
                  else {
                    setMode(item as ThemeMode);
                    setVariant(0);
                  }
                }}
              >
                {item === "light" ? "فاتح" : "داكن"}
              </button>
            ))}
          </div>
          <span className="tiny muted">{VARIANTS[mode][variant % VARIANTS[mode].length].name}</span>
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
