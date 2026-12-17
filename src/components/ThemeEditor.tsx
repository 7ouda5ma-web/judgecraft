"use client";

import { useState } from "react";
import { saveAccent } from "@/app/ops-7f21c9/actions";
import { THEME_PRESETS, tokensFromSettings, themeVars, type ThemeTokens } from "@/lib/theme";

/**
 * The palette is previewed on the whole site before it is saved: picking a
 * preset (or a custom accent) rewrites the CSS variables immediately, "حفظ
 * الثيم" commits it for every visitor, and "رجوع للمحفوظ" puts back what the
 * site is actually running with.
 */
export default function ThemeEditor({ settings }: { settings: Record<string, string> }) {
  const saved = tokensFromSettings(settings);
  const [tokens, setTokens] = useState<ThemeTokens>(saved);
  const [activeId, setActiveId] = useState<string | null>(
    THEME_PRESETS.find((preset) => preset.tokens.accent === saved.accent && preset.tokens.bg === saved.bg)?.id ?? null
  );

  const preview = (next: ThemeTokens, id: string | null) => {
    setTokens(next);
    setActiveId(id);
    const vars = themeVars(next);
    for (const [key, value] of Object.entries(vars)) {
      document.documentElement.style.setProperty(key, value);
    }
    document.documentElement.setAttribute("data-theme", next.mode);
    document.documentElement.style.colorScheme = next.mode;
  };

  const revert = () => preview(saved, null);

  return (
    <form action={saveAccent} className="card stack" style={{ gap: 12 }}>
      <h2 className="h3" style={{ margin: 0 }}>
        الألوان والمظهر
      </h2>
      <p className="tiny muted" style={{ margin: 0 }}>
        اختار ثيم جاهز وشوف النتيجة على الصفحة قبل الحفظ. «رجوع للمحفوظ» بيرجّع الألوان اللي الموقع شغال بيها دلوقتي.
      </p>

      <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
        {THEME_PRESETS.map((preset) => {
          const on = activeId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => preview(preset.tokens, preset.id)}
              aria-pressed={on}
              className="stack"
              style={{
                gap: 8,
                padding: 10,
                minWidth: 138,
                borderRadius: 12,
                cursor: "pointer",
                textAlign: "right",
                background: preset.tokens.bg,
                border: on ? `2px solid ${preset.tokens.accent}` : "1px solid rgb(255 255 255 / 0.16)",
                boxShadow: on ? `0 0 0 3px ${preset.tokens.accent}33` : "none",
              }}
            >
              <span className="row" style={{ gap: 6 }}>
                <span style={{ width: 18, height: 18, borderRadius: 6, background: preset.tokens.bg, border: "1px solid #ffffff33" }} />
                <span style={{ width: 18, height: 18, borderRadius: 6, background: preset.tokens.surface, border: "1px solid #ffffff33" }} />
                <span style={{ width: 18, height: 18, borderRadius: 6, background: preset.tokens.accent, border: "1px solid #ffffff33" }} />
                <span style={{ width: 18, height: 18, borderRadius: 6, background: preset.tokens.text, border: "1px solid #ffffff33" }} />
              </span>
              <span style={{ color: preset.tokens.text, fontSize: 12.5, fontWeight: 700 }}>{preset.name_ar}</span>
              <span style={{ color: preset.tokens.accent, fontSize: 10.5 }} dir="ltr">
                {preset.tokens.mode === "light" ? "نهاري" : "ليلي"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span className="small muted">لون مخصص:</span>
        <input
          type="color"
          value={tokens.accent}
          onChange={(event) => preview({ ...tokens, accent: event.target.value }, null)}
          aria-label="لون مخصص"
          style={{ width: 40, height: 32, background: "transparent", border: 0, cursor: "pointer" }}
        />
        <span className="chip tiny" dir="ltr">
          {tokens.accent}
        </span>
        <span className="chip tiny" dir="ltr">
          {tokens.mode === "light" ? "light" : "dark"}
        </span>
      </div>

      <input type="hidden" name="accent" value={tokens.accent} />
      <input type="hidden" name="theme_mode" value={tokens.mode} />
      <input type="hidden" name="theme_bg" value={tokens.bg} />
      <input type="hidden" name="theme_surface" value={tokens.surface} />
      <input type="hidden" name="theme_text" value={tokens.text} />
      <input type="hidden" name="theme_primary" value={tokens.primary} />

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
