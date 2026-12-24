// @ts-check
// Nightwire's adjustable design values. theme.module.css turns them into
// tokens; its fallback values are DEFAULT_LOOK's, and a unit test keeps them equal.
// Lightness is fixed in the CSS (except the accent's, in a safe range), so
// text stays readable whatever the hues.
/** @import { FontId, Look, LookNumber, Range } from "./look.mjs" */

/** @type {Look} */
export const DEFAULT_LOOK = {
  base: 277, tint: 1, accent: 106, accentChroma: 0.185, accentLight: 0.91, second: 262, alert: 8,
  cut: 10, radius: 0, row: 56, glow: 0.55, grid: 0.75, font: "chakra",
};

const HUE = { min: 0, max: 360, step: 1 };
/** @type {Record<LookNumber, Range>} */
export const RANGES = {
  base: HUE,
  tint: { min: 0, max: 1.5, step: 0.05 },
  accent: HUE,
  accentChroma: { min: 0.04, max: 0.24, step: 0.005 },
  accentLight: { min: 0.7, max: 0.92, step: 0.01 },
  second: HUE,
  alert: HUE,
  cut: { min: 0, max: 20, step: 1 },
  radius: { min: 0, max: 16, step: 1 },
  row: { min: 48, max: 80, step: 2 },
  glow: { min: 0, max: 1, step: 0.05 },
  grid: { min: 0, max: 1, step: 0.05 },
};

/** @type {Record<FontId, string>} */
export const FONTS = {
  chakra: "var(--font-chakra)",
  sans: "var(--font-instrument-sans)",
  mono: "var(--font-jetbrains-mono)",
};

/** Clamps and snaps every number; anything missing or malformed gets its default. @param {unknown} stored @returns {Look} */
export function sanitizeLook(stored) {
  const raw = /** @type {Record<string, unknown>} */ (typeof stored === "object" && stored !== null ? stored : {});
  const look = { ...DEFAULT_LOOK };
  for (const key of /** @type {LookNumber[]} */ (Object.keys(RANGES))) {
    const value = raw[key];
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const { min, max, step } = RANGES[key];
    const snapped = Math.round(Math.min(max, Math.max(min, value)) / step) * step;
    look[key] = Number(snapped.toFixed(3));
  }
  if (typeof raw.font === "string" && Object.hasOwn(FONTS, raw.font)) look.font = /** @type {FontId} */ (raw.font);
  return look;
}

/** The look as the custom properties theme.module.css reads. @param {Look} look @returns {Record<`--nw-${string}`, string>} */
export function toVars(look) {
  return {
    "--nw-base": `${look.base}`,
    "--nw-tint": `${look.tint}`,
    "--nw-accent": `${look.accent}`,
    "--nw-accent-chroma": `${look.accentChroma}`,
    "--nw-accent-light": `${look.accentLight}`,
    "--nw-second": `${look.second}`,
    "--nw-alert": `${look.alert}`,
    "--nw-cut": `${look.cut}px`,
    "--nw-radius": `${look.radius}px`,
    "--nw-row": `${look.row}px`,
    "--nw-glow": `${look.glow}`,
    "--nw-grid": `${look.grid}`,
    "--nw-font": FONTS[look.font],
  };
}
