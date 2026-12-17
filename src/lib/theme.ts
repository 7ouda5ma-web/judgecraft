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

/**
 * The palettes each mode cycles through. Pressing فاتح again moves to the next
 * light palette, pressing داكن again moves to the next dark one, so the same
 * button walks through the colours. Every entry is a full palette, so the whole
 * app follows it: page, cards, inputs, buttons, editor.
 */
export const MODE_PALETTES: Record<ThemeMode, { id: string; name_ar: string; tokens: ThemeTokens }[]> = {
  dark: [
    { id: "navy-gold", name_ar: "كحلي وذهبي", tokens: { mode: "dark", primary: "#0a1420", accent: "#d9b45a", bg: "#060b13", surface: "#101f30", text: "#e8eef6" } },
    { id: "ink-teal", name_ar: "حبري وفيروزي", tokens: { mode: "dark", primary: "#07201f", accent: "#2fbfa4", bg: "#05100f", surface: "#0d2422", text: "#e6f5f1" } },
    { id: "midnight-rose", name_ar: "ليلي ووردي", tokens: { mode: "dark", primary: "#20101a", accent: "#e2769b", bg: "#0d0710", surface: "#251426", text: "#f7e8ee" } },
    { id: "graphite-amber", name_ar: "رمادي وكهرماني", tokens: { mode: "dark", primary: "#161616", accent: "#e8a33d", bg: "#0b0b0b", surface: "#1b1b1b", text: "#f2efe9" } },
    { id: "forest-lime", name_ar: "غامق وليموني", tokens: { mode: "dark", primary: "#0c1a10", accent: "#9ad14b", bg: "#070f09", surface: "#122315", text: "#ecf5e6" } },
    { id: "royal-ice", name_ar: "ملكي وأزرق فاتح", tokens: { mode: "dark", primary: "#0b1430", accent: "#7fb2ff", bg: "#060a1a", surface: "#111c3a", text: "#e8eefc" } },
  ],
  light: [
    { id: "white-green", name_ar: "أبيض وأخضر", tokens: { mode: "light", primary: "#e8f2ec", accent: "#1f7a4d", bg: "#f5f8f6", surface: "#ffffff", text: "#0f1a14" } },
    { id: "paper-gold", name_ar: "ورقي وذهبي", tokens: { mode: "light", primary: "#f3efe6", accent: "#9a7526", bg: "#faf7f1", surface: "#ffffff", text: "#1e1a12" } },
    { id: "mist-blue", name_ar: "أزرق فاتح", tokens: { mode: "light", primary: "#e7eef7", accent: "#2a5f9e", bg: "#f4f8fc", surface: "#ffffff", text: "#111c2a" } },
    { id: "sand-terracotta", name_ar: "رملي وطيني", tokens: { mode: "light", primary: "#f4ece4", accent: "#b4552f", bg: "#fbf6f2", surface: "#ffffff", text: "#231812" } },
    { id: "mint-plum", name_ar: "نعناعي وبرقوقي", tokens: { mode: "light", primary: "#eaf3ef", accent: "#6a3f7a", bg: "#f7fbf9", surface: "#ffffff", text: "#191320" } },
    { id: "plain-slate", name_ar: "رمادي هادي", tokens: { mode: "light", primary: "#eceff2", accent: "#3c4a5a", bg: "#f7f9fa", surface: "#ffffff", text: "#141a21" } },
  ],
};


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
