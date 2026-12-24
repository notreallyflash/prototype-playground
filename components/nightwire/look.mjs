// @ts-check
// Nightwire's adjustable design values: DEFAULT_LOOK is the shipped look, and
// toVars() gives the custom properties theme.module.css reads.
// Lightness is fixed in the CSS (except the accent's, in a safe range), so
// text stays readable whatever the hues.
/** @import { FontId, Look, LookNumber, Part, PartId, Range, Shape } from "./look.mjs" */

/** @type {Look} */
export const DEFAULT_LOOK = {
  base: 277, tint: 1, accent: 106, accentChroma: 0.185, accentLight: 0.91, second: 262, alert: 8,
  glow: 0.55, grid: 0.75, font: "chakra",
  parts: {
    row: { shape: "cut", corner: 10, size: 64 },
    button: { shape: "rectangle", corner: 10, size: 48 },
    field: { shape: "rectangle", corner: 10, size: 48 },
    chip: { shape: "rectangle", corner: 10, size: 44 },
    option: { shape: "rectangle", corner: 10, size: 44 },
    check: { shape: "rectangle", corner: 4, size: 20 },
    block: { shape: "rectangle", corner: 4, size: 14 },
  },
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
  glow: { min: 0, max: 1, step: 0.05 },
  grid: { min: 0, max: 1, step: 0.05 },
};
export const CORNER_RANGE = { min: 2, max: 24, step: 1 };

/** @type {readonly Shape[]} */
const WITH_TEXT = ["rectangle", "rounded", "round", "cut", "bevelled", "slanted", "arrow", "hexagon"];
/** A triangle has no room for text, so only the components without any offer it. @type {readonly Shape[]} */
const WITHOUT_TEXT = [...WITH_TEXT, "triangle"];

/** Heights start where the component is still 44px to press; a checkbox sits in its own 44px button. @type {Record<PartId, { shapes: readonly Shape[], size: Range }>} */
export const PARTS = {
  row: { shapes: WITH_TEXT, size: { min: 52, max: 96, step: 2 } },
  button: { shapes: WITH_TEXT, size: { min: 44, max: 64, step: 2 } },
  field: { shapes: WITH_TEXT, size: { min: 44, max: 64, step: 2 } },
  chip: { shapes: WITH_TEXT, size: { min: 44, max: 60, step: 2 } },
  option: { shapes: WITH_TEXT, size: { min: 44, max: 60, step: 2 } },
  check: { shapes: WITHOUT_TEXT, size: { min: 16, max: 32, step: 1 } },
  block: { shapes: WITHOUT_TEXT, size: { min: 8, max: 28, step: 1 } },
};

/** @type {Record<FontId, string>} */
export const FONTS = {
  chakra: "var(--font-chakra)",
  sans: "var(--font-instrument-sans)",
  mono: "var(--font-jetbrains-mono)",
};

/** Whether the corner size changes anything. @param {Shape} shape */
export const hasCorner = (shape) => !["rectangle", "round", "triangle"].includes(shape);

/** @param {Shape} shape @param {number} corner */
export const cornerRadius = (shape, corner) => (shape === "round" ? "999px" : shape === "rounded" ? `${corner}px` : "0px");

/** @param {Shape} shape @param {number} corner px @returns {string} a clip-path */
export function clipPath(shape, corner) {
  const y = `${corner}px`;
  // Never past the middle of a narrow component.
  const x = `min(${corner}px, 50%)`;
  const right = `calc(100% - ${x})`;
  const bottom = `calc(100% - ${y})`;
  switch (shape) {
    case "cut": return `polygon(0 0, 100% 0, 100% ${bottom}, ${right} 100%, 0 100%)`;
    case "bevelled": return `polygon(${x} 0, ${right} 0, 100% ${y}, 100% ${bottom}, ${right} 100%, ${x} 100%, 0 ${bottom}, 0 ${y})`;
    case "slanted": return `polygon(${x} 0, 100% 0, ${right} 100%, 0 100%)`;
    case "arrow": return `polygon(0 0, ${right} 0, 100% 50%, ${right} 100%, 0 100%)`;
    case "hexagon": return `polygon(${x} 0, ${right} 0, 100% 50%, ${right} 100%, ${x} 100%, 0 50%)`;
    case "triangle": return "polygon(50% 0, 100% 100%, 0 100%)";
    default: return "none";
  }
}

/** Extra space at each side that keeps content inside the shape. @param {Part} part @returns {[left: number, right: number]} */
function padding({ shape, corner }) {
  if (shape === "round") return [6, 6];
  if (shape === "slanted" || shape === "hexagon") return [Math.round(corner * 0.6), Math.round(corner * 0.6)];
  return shape === "arrow" ? [0, Math.round(corner * 0.8)] : [0, 0];
}

/** @param {number} value @param {Range} range */
const snap = (value, { min, max, step }) => Number((Math.round(Math.min(max, Math.max(min, value)) / step) * step).toFixed(3));
/** @param {unknown} value @returns {Record<string, unknown>} */
const record = (value) => /** @type {Record<string, unknown>} */ (typeof value === "object" && value !== null ? value : {});
/** @param {unknown} value @param {Range} range @param {number} fallback */
const number = (value, range, fallback) => (typeof value === "number" && Number.isFinite(value) ? snap(value, range) : fallback);

/** Clamps and snaps every number; anything missing or malformed gets its default. @param {unknown} stored @returns {Look} */
export function sanitizeLook(stored) {
  const raw = record(stored);
  const rawParts = record(raw.parts);
  const look = { ...DEFAULT_LOOK, parts: { ...DEFAULT_LOOK.parts } };
  for (const key of /** @type {LookNumber[]} */ (Object.keys(RANGES))) look[key] = number(raw[key], RANGES[key], DEFAULT_LOOK[key]);
  if (typeof raw.font === "string" && Object.hasOwn(FONTS, raw.font)) look.font = /** @type {FontId} */ (raw.font);
  for (const id of /** @type {PartId[]} */ (Object.keys(PARTS))) {
    const part = record(rawParts[id]);
    const fallback = DEFAULT_LOOK.parts[id];
    look.parts[id] = {
      shape: PARTS[id].shapes.find((shape) => shape === part.shape) ?? fallback.shape,
      corner: number(part.corner, CORNER_RANGE, fallback.corner),
      size: number(part.size, PARTS[id].size, fallback.size),
    };
  }
  return look;
}

/** The look as the custom properties theme.module.css reads. @param {Look} look @returns {Record<`--nw-${string}`, string>} */
export function toVars(look) {
  /** @type {Record<`--nw-${string}`, string>} */
  const vars = {
    "--nw-base": `${look.base}`,
    "--nw-tint": `${look.tint}`,
    "--nw-accent": `${look.accent}`,
    "--nw-accent-chroma": `${look.accentChroma}`,
    "--nw-accent-light": `${look.accentLight}`,
    "--nw-second": `${look.second}`,
    "--nw-alert": `${look.alert}`,
    "--nw-glow": `${look.glow}`,
    "--nw-grid": `${look.grid}`,
    "--nw-font": FONTS[look.font],
    // Notes, the toast and focus outlines: rounded with the text fields, but never fully.
    "--nw-radius": look.parts.field.shape === "round" ? "12px" : cornerRadius(look.parts.field.shape, Math.min(12, look.parts.field.corner)),
    // A triangle's sides slope, so its fill steps further in to leave an even
    // line: a checkbox is about square, a week block wide and flat.
    "--nw-check-inset-y": look.parts.check.shape === "triangle" ? "2.2" : "1",
    "--nw-check-inset-x": look.parts.check.shape === "triangle" ? "1.6" : "1",
    "--nw-block-inset-y": look.parts.block.shape === "triangle" ? "1.2" : "1",
    "--nw-block-inset-x": look.parts.block.shape === "triangle" ? "4" : "1",
    // The tick moves down into a triangle's wide end.
    "--nw-tick": look.parts.check.shape === "triangle" ? "0.45" : "0.75",
    "--nw-tick-drop": look.parts.check.shape === "triangle" ? "35%" : "0%",
  };
  for (const id of /** @type {PartId[]} */ (Object.keys(PARTS))) {
    const part = look.parts[id];
    // Two corners share a side, so neither passes its middle.
    const corner = Math.min(part.corner, part.size / 2);
    const [left, right] = padding({ ...part, corner });
    vars[`--nw-${id}-clip`] = clipPath(part.shape, corner);
    vars[`--nw-${id}-radius`] = cornerRadius(part.shape, corner);
    vars[`--nw-${id}-size`] = `${part.size}px`;
    vars[`--nw-${id}-left`] = `${left}px`;
    vars[`--nw-${id}-right`] = `${right}px`;
  }
  return vars;
}
