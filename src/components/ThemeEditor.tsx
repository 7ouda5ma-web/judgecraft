"use client";

import { useState } from "react";
import { saveAccent } from "@/app/ops-7f21c9/actions";

const PRESETS = ["#d9b45a", "#7ec8e3", "#8fe3a1", "#e39ac4", "#f0a45a"];

function triplet(hex: string): string {
  const value = parseInt(hex.replace("#", ""), 16);
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
}

/**
 * The accent is previewed on the whole site before it is saved: picking a colour
 * changes the CSS variable immediately, "حفظ الثيم" commits it, and "رجوع
 * للمحفوظ" puts back the colour the site is actually running with.
 */
export default function ThemeEditor({ stored }: { stored: string }) {
  const [accent, setAccent] = useState(stored);

  const preview = (next: string) => {
    setAccent(next);
    document.documentElement.style.setProperty("--accent-rgb", triplet(next));
  };

  const revert = () => {
    setAccent(stored);
    document.documentElement.style.setProperty("--accent-rgb", triplet(stored));
  };

  return (
    <form action={saveAccent} className="card stack" style={{ gap: 10 }}>
      <h2 className="h3" style={{ margin: 0 }}>
        الألوان والمظهر
      </h2>
      <p className="tiny muted" style={{ margin: 0 }}>
        غيّر اللون وشوف النتيجة على الصفحة قبل الحفظ. «رجوع للمحفوظ» بيرجّع اللون اللي الموقع شغال بيه دلوقتي.
      </p>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => preview(preset)}
            aria-label={`لون ${preset}`}
            style={{
              width: 30,
              height: 30,
              borderRadius: 9,
              background: preset,
              border: accent === preset ? "2px solid #fff" : "1px solid rgb(255 255 255 / 0.25)",
              cursor: "pointer",
            }}
          />
        ))}
        <input
          type="color"
          value={accent}
          onChange={(event) => preview(event.target.value)}
          aria-label="لون مخصص"
          style={{ width: 40, height: 32, background: "transparent", border: 0, cursor: "pointer" }}
        />
        <span className="chip tiny" dir="ltr">
          {accent}
        </span>
      </div>
      <input type="hidden" name="accent" value={accent} />
      <div className="row" style={{ gap: 8 }}>
        <button type="submit" className="btn btn-gold btn-sm">
          حفظ الثيم
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={revert}>
          رجوع للمحفوظ
        </button>
      </div>
    </form>
  );
}
