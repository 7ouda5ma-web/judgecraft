import type { CSSProperties } from "react";

export type ThemeMode = "dark" | "light";

export type ThemeTokens = {
  mode: ThemeMode;
  primary: string;
  accent: string;
  bg: string;
  surface: string;
  text: string;
};

/**
 * The theme presets the old platform shipped, with the same ids, names and
 * colours. Each one is a full palette, not just an accent: mode, background,
 * surface, text and primary come along with the accent.
 */
export const THEME_PRESETS: { id: string; name_ar: string; tokens: ThemeTokens }[] = [
  {
    id: "navy-gold",
    name_ar: "داكن — كحلي وذهبي",
    tokens: { mode: "dark", primary: "#0a1420", accent: "#d9b45a", bg: "#060b13", surface: "#101f30", text: "#e8eef6" },
  },
  {
    id: "white-green",
    name_ar: "فاتح — أبيض وأخضر",
    tokens: { mode: "light", primary: "#e8f2ec", accent: "#1f7a4d", bg: "#f5f8f6", surface: "#ffffff", text: "#0f1a14" },
  },
];

export const DEFAULT_TOKENS: ThemeTokens = THEME_PRESETS[0].tokens;

/** The two modes the platform offers: داكن (navy/gold) and فاتح (white/green). */
export const MODE_TOKENS: Record<ThemeMode, ThemeTokens> = {
  dark: THEME_PRESETS.find((preset) => preset.id === "navy-gold")!.tokens,
  light: THEME_PRESETS.find((preset) => preset.id === "white-green")!.tokens,
};

/**
 * The palette as a stylesheet rule instead of inline styles. Inline custom
 * properties on <html> outrank every stylesheet rule, which is why the light
 * mode used to restyle only the header: the dark values stayed inline and won.
 */
export function themeCss(tokens: ThemeTokens): string {
  const vars = themeVars(tokens);
  return `:root{${Object.entries(vars)
    .map(([key, value]) => `${key}:${value}`)
    .join(";")}}`;
}

function clamp(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function hexToRgbTriplet(hex: string): string {
  const value = parseInt(hex.replace("#", ""), 16);
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
}

function parts(hex: string): [number, number, number] {
  const value = parseInt(hex.replace("#", ""), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function toHex(rgb: [number, number, number]): string {
  return `#${rgb.map((channel) => clamp(channel).toString(16).padStart(2, "0")).join("")}`;
}

/** Mixes two colours; weight is how much of `other` ends up in the result. */
export function mix(a: string, b: string, weight: number): string {
  const [ar, ag, ab] = parts(a);
  const [br, bg, bb] = parts(b);
  return toHex([ar + (br - ar) * weight, ag + (bg - ag) * weight, ab + (bb - ab) * weight]);
}

export function tokensFromSettings(settings: Record<string, string>): ThemeTokens {
  const pick = (key: string, fallback: string) => {
    const value = (settings[key] || "").trim();
    return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  };
  return {
    mode: settings.theme_mode === "light" ? "light" : "dark",
    primary: pick("theme_primary", DEFAULT_TOKENS.primary),
    accent: pick("accent", DEFAULT_TOKENS.accent),
    bg: pick("theme_bg", DEFAULT_TOKENS.bg),
    surface: pick("theme_surface", DEFAULT_TOKENS.surface),
    text: pick("theme_text", DEFAULT_TOKENS.text),
  };
}

/** The CSS variables every page reads, derived from the saved tokens. */
export function themeVars(tokens: ThemeTokens): Record<string, string> {
  return {
    "--bg-rgb": hexToRgbTriplet(tokens.bg),
    "--surface-rgb": hexToRgbTriplet(tokens.surface),
    "--surface2-rgb": hexToRgbTriplet(mix(tokens.surface, tokens.text, 0.08)),
    "--text-rgb": hexToRgbTriplet(tokens.text),
    "--text-soft-rgb": hexToRgbTriplet(mix(tokens.text, tokens.bg, 0.24)),
    "--primary-rgb": hexToRgbTriplet(tokens.primary),
    "--accent-rgb": hexToRgbTriplet(tokens.accent),
    "--accent-soft-rgb": hexToRgbTriplet(mix(tokens.accent, tokens.text, 0.35)),
  };
}

export function themeStyle(settings: Record<string, string>): CSSProperties {
  return themeVars(tokensFromSettings(settings)) as CSSProperties;
}
