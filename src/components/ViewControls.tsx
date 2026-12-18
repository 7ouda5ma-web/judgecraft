"use client";

import { useEffect, useRef, useState } from "react";
import { MODE_PALETTES, themeVars, type ThemeMode } from "@/lib/theme";

const VARIANTS = {
  light: MODE_PALETTES.light.map((entry) => ({ id: entry.id, name: entry.name_ar, vars: themeVars(entry.tokens) })),
  dark: MODE_PALETTES.dark.map((entry) => ({ id: entry.id, name: entry.name_ar, vars: themeVars(entry.tokens) })),
};

type Mode = "light" | "dark";
const KEY = "jc_view_v2";

/**
 * سلّم الدرجات اللي شريط السطوع بيمشي عليه، مرتّب من أقل سطوع لأعلاه:
 * الفاتح: طيني/أحمر → ورقي/أصفر → أبيض وأخضر → أزرق فاتح.
 * الداكن: ليلي ووردي (بنفسجي) → كحلي وذهبي → ملكي وأزرق فاتح.
 * عند ١٠٠٪ الدرجة الافتراضية زي ما هي، فمفيش أي تغيير لحد ما يلمس الشريط.
 */
const LADDERS: Record<Mode, string[]> = {
  dark: ["midnight-rose", "navy-gold", "royal-ice"],
  light: ["sand-terracotta", "paper-gold", "white-green", "mist-blue"],
};

/** الدرجة اللي شريط السطوع بيختارها، مع الاحتفاظ بزرار فاتح/داكن بيقلب بين الدرجات. */
function resolvePalette(mode: Mode, brightness: number, variant: number) {
  const list = VARIANTS[mode];
  const fallback = list[variant % list.length];
  if (brightness === 100) return fallback;
  const ladder = LADDERS[mode];
  const clamped = Math.min(130, Math.max(60, brightness));
  const step = Math.round(((clamped - 60) / 70) * (ladder.length - 1));
  const id = ladder[step];
  return list.find((entry) => entry.id === id) ?? fallback;
}

/**
 * The appearance switch in the header is for the person pressing it, and only
 * for as long as they are on the site: the choice lives in sessionStorage, so
 * it is never written to the account, never sent to the server, never reaches
 * another visitor, and a new visit starts from the site's own theme again.
 * The theme that everyone sees is the one saved from the admin dashboard.
 */
export default function ViewControls() {
  const [mode, setMode] = useState<Mode>("dark");
  const [variant, setVariant] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [open, setOpen] = useState(false);
  // Only a press from the visitor is worth remembering. Applying the server's
  // own theme on mount is not a choice, and storing it would pin this session
  // to a theme the site may no longer have.
  const touched = useRef(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(KEY) ?? "{}") as {
        mode?: Mode;
        brightness?: number;
        variant?: number;
      };
      // The server rendered the site's own theme; this only fills in a choice
      // the visitor made earlier in this same session.
      const server = document.documentElement.dataset.theme;
      if (saved.mode === "light" || saved.mode === "dark") setMode(saved.mode);
      else if (server === "light" || server === "dark") setMode(server);
      if (typeof saved.brightness === "number") setBrightness(saved.brightness);
      if (typeof saved.variant === "number") setVariant(saved.variant);
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = mode;
    // The whole app reads these variables, so switching the mode, the palette
    // or the brightness tone here restyles every page, card, input and panel.
    const chosen = resolvePalette(mode, brightness, variant);
    for (const [key, value] of Object.entries(chosen.vars)) root.style.setProperty(key, value);
    // A bounded filter: enough to feel brighter or dimmer, never enough to wash
    // text out or bury the controls. The colour shift above does the rest.
    const filterPct = Math.round(100 + (brightness - 100) * 0.2);
    root.style.filter = brightness === 100 ? "" : `brightness(${Math.min(106, Math.max(92, filterPct))}%)`;
    if (!touched.current) return;
    try {
      // Session storage, not local storage and not a cookie: the switch is for
      // this visit only. The values are kept alongside so the next page can
      // paint them before it renders instead of flashing the site default.
      window.sessionStorage.setItem(KEY, JSON.stringify({ mode, brightness, variant, vars: chosen.vars }));
    } catch {
      /* storage can be unavailable */
    }
  }, [mode, brightness, variant]);

  const shown = resolvePalette(mode, brightness, variant);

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
                  touched.current = true;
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
          <span className="tiny muted">{shown.name}</span>
          <label className="tiny muted" htmlFor="jc-brightness">
            السطوع {brightness}%
          </label>
          <input
            id="jc-brightness"
            type="range"
            min={60}
            max={130}
            value={brightness}
            onChange={(event) => {
              touched.current = true;
              setBrightness(Number(event.target.value));
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
