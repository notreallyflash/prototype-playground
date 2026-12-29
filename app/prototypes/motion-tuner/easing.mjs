// @ts-check
// Pure logic: no React, no DOM. Tested in easing.test.mjs.
import { DEFAULT_SETTINGS, DURATION_RANGE, PRESET_GROUPS, RANDOM_DURATION, RANDOM_Y, X_RANGE, Y_RANGE } from "./data.mjs";
/** @import { Bezier, MotionSettings, Range } from "./types" */

/** @param {number} value @param {Pick<Range, "min" | "max">} range */
export const clamp = (value, { min, max }) => Math.min(max, Math.max(min, value));

/** Clamps, rounds to a multiple of `unit` and cleans up float noise. @param {number} value @param {Range} range @param {number} unit */
// `+ 0` turns -0 into 0.
const roundTo = (value, range, unit) => Number((Math.round(clamp(value, range) / unit) * unit).toFixed(3)) + 0;

/** To the coarse step, for sliders and dragging. @param {number} value @param {Range} range */
export const snap = (value, range) => roundTo(value, range, range.step);

/** To the finest step, for typed and nudged values. @param {number} value @param {Range} range */
export const refine = (value, range) => roundTo(value, range, range.precision);

/** A typed number, or null while it isn't one yet ("", "-", "0.2x"). @param {string} text */
export function parseNumber(text) {
  const clean = text.trim().replace(",", ".").replace("−", "-");
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(clean) ? Number(clean) : null;
}

/** How far an arrow key goes: Shift is coarse, Alt is fine. @param {Range} range @param {{ shiftKey: boolean, altKey: boolean }} keys */
export function nudgeSize(range, { shiftKey, altKey }) {
  const base = range.precision * 10;
  return shiftKey ? base * 10 : altKey ? range.precision : base;
}

/** X1, Y1, X2, Y2: even indexes are x. @param {number} index */
export const rangeOf = (index) => (index % 2 === 0 ? X_RANGE : Y_RANGE);

/** @param {Bezier} curve @param {number} index @param {number} value @returns {Bezier} */
export function setCurvePoint(curve, index, value) {
  const next = /** @type {Bezier} */ ([...curve]);
  next[index] = refine(value, rangeOf(index));
  return next;
}

/** @param {Bezier} curve @param {0 | 1} handle @param {number} x @param {number} y @returns {Bezier} */
export const setHandle = (curve, handle, x, y) => setCurvePoint(setCurvePoint(curve, handle * 2, x), handle * 2 + 1, y);

/** @param {Bezier} a @param {Bezier} b */
export const sameCurve = (a, b) => a.every((n, i) => Math.abs(n - b[i]) < 0.0005);

/** @param {Bezier} curve */
export const toCssEasing = (curve) => `cubic-bezier(${curve.map((n) => Number(n.toFixed(3))).join(", ")})`;

/** @param {Bezier} curve */
export const findPreset = (curve) => PRESET_GROUPS.flatMap((group) => group.presets).find((preset) => sameCurve(preset.curve, curve));

/** @param {Bezier} curve */
export const curveName = (curve) => findPreset(curve)?.label ?? "Custom";

/** @param {() => number} random @returns {MotionSettings} */
export function randomSettings(random = Math.random) {
  /** @param {Pick<Range, "min" | "max">} range */
  const between = ({ min, max }) => min + random() * (max - min);
  return {
    duration: snap(between(RANDOM_DURATION), DURATION_RANGE),
    curve: [snap(random(), X_RANGE), snap(between(RANDOM_Y), Y_RANGE), snap(random(), X_RANGE), snap(between(RANDOM_Y), Y_RANGE)],
  };
}

/** @param {unknown} n @returns {n is number} */
const isNumber = (n) => typeof n === "number" && Number.isFinite(n);

/** A stored curve (possibly old or corrupt), or null when it isn't one. @param {unknown} stored @returns {Bezier | null} */
export function sanitizeCurve(stored) {
  if (!Array.isArray(stored) || stored.length !== 4 || !stored.every(isNumber)) return null;
  return /** @type {Bezier} */ (stored.map((n, i) => refine(n, rangeOf(i))));
}

/** @param {unknown} stored @returns {MotionSettings} */
export function sanitizeSettings(stored) {
  if (typeof stored !== "object" || stored === null) return DEFAULT_SETTINGS;
  const { duration, curve: storedCurve } = /** @type {Record<string, unknown>} */ (stored);
  const curve = sanitizeCurve(storedCurve);
  if (!isNumber(duration) || !curve) return DEFAULT_SETTINGS;
  return { duration: refine(duration, DURATION_RANGE), curve };
}

/** SVG path in a unit box with y flipped, so "up" is progress. @param {Bezier} curve */
export const curvePath = ([x1, y1, x2, y2]) => `M 0 1 C ${x1} ${1 - y1}, ${x2} ${1 - y2}, 1 0`;
