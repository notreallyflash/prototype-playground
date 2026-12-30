// @ts-check
// Pure logic: no React, no DOM. Tested in easing.test.mjs.
import { region } from "../../../lib/region.mjs";
import { DEFAULT_SETTINGS, DURATION_RANGE, FEEL_ORDER, PRESET_GROUPS, RANDOM_DURATION, RANDOM_Y, SAVED_MAX, X_RANGE, Y_RANGE } from "./data.mjs";
/** @import { Bezier, EasingPreset, MotionSettings, Range, SavedCurve } from "./types" */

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

/**
 * A typed duration, or null when it isn't clearly one. A comma only separates
 * thousands: "1,200" is 1200, and "1,20" is nothing. Neither is "1.200", which
 * means 1200 in some countries and 1.2 in others.
 * @param {string} text
 */
export function parseWhole(text) {
  const clean = text.trim();
  const plain = /^[+-]?\d{1,3}(\.\d{3})+$/.test(clean) ? null : region.ungroup(clean);
  return plain === null ? null : parseNumber(plain);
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

const PRESETS = PRESET_GROUPS.flatMap((group) => group.presets);

/** The presets with a plain name, to start from. */
export const FEELS = FEEL_ORDER.map((id) => /** @type {Required<EasingPreset>} */ (PRESETS.find((preset) => preset.id === id)));

/** What `transition` uses when no easing is given: CSS `ease`. */
export const BROWSER_DEFAULT = /** @type {EasingPreset} */ (PRESETS.find((preset) => preset.id === "ease")).curve;

/** @param {Bezier} curve */
export const findPreset = (curve) => PRESETS.find((preset) => sameCurve(preset.curve, curve));

/** @param {Pick<SavedCurve, "id">} saved */
export const savedName = ({ id }) => `Curve ${id}`;

/** The plain name with the usual one, so one teaches the other. @param {Bezier} curve @param {SavedCurve[]} saved */
export function curveName(curve, saved = []) {
  const preset = findPreset(curve);
  if (!preset) {
    const own = saved.find((one) => sameCurve(one.curve, curve));
    return own ? savedName(own) : "Your curve";
  }
  return preset.feel ? `${preset.feel.name} (${preset.label})` : preset.label;
}

/** One axis of the curve at t. @param {number} a @param {number} b @param {number} t */
const bezierAt = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;

/** How far along the motion is once this share of its time has passed. @param {Bezier} curve @param {number} time */
export function progressAt([x1, y1, x2, y2], time) {
  let [low, high] = [0, 1];
  for (let i = 0; i < 30; i++) {
    const t = (low + high) / 2;
    if (bezierAt(x1, x2, t) < time) low = t;
    else high = t;
  }
  return bezierAt(y1, y2, (low + high) / 2);
}

/** What a curve feels like, for someone who doesn't read curves. @param {Bezier} curve */
export function describeCurve(curve) {
  const way = Array.from({ length: 101 }, (_, i) => progressAt(curve, i / 100));
  const [early, half, late] = [way[25], way[50], way[75]];
  const even = Math.abs(early - 0.25) < 0.04 && Math.abs(half - 0.5) < 0.04 && Math.abs(late - 0.75) < 0.04;
  const speed = even
    ? "The same speed all the way."
    : early > 0.3 && late > 0.8
      ? "Starts fast, then settles."
      : early < 0.2 && late < 0.7
        ? "Starts slowly, then rushes off."
        : early < 0.2 && late > 0.8
          ? "Starts gently and stops gently."
          : "Changes speed along the way.";
  const back = Math.min(...way) < -0.005 ? " Pulls back first." : "";
  const past = Math.max(...way) > 1.005 ? " Goes past the end and comes back." : "";
  return speed + back + past;
}

/** Two curves in numbers, at the moment they are furthest apart. @param {Bezier} curve @param {Bezier} compared */
export function describeDifference(curve, compared) {
  if (sameCurve(curve, compared)) return "Both are the same. Change this one to see them part.";
  const percent = (/** @type {number} */ n) => Math.round(n * 100);
  const [at] = [0.25, 0.5, 0.75]
    .map((time) => ({ time, solid: progressAt(curve, time), dashed: progressAt(compared, time) }))
    .sort((a, b) => Math.abs(b.solid - b.dashed) - Math.abs(a.solid - a.dashed));
  return `After ${percent(at.time)}% of the time, solid is ${percent(at.solid)}% there and dashed is ${percent(at.dashed)}%.`;
}

/** @param {number} ms */
export const describeDuration = (ms) =>
  ms < 120 ? "so quick it can be missed." : ms <= 300 ? "quick, a good fit for pointing and pressing." : ms <= 500 ? "steady, a good fit for panels and cards." : ms <= 1000 ? "slow for everyday use, but easy to study." : "very slow, for studying the curve.";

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

/** Keeps every saved curve that is still whole. @param {unknown} stored @returns {SavedCurve[]} */
export function sanitizeSaved(stored) {
  if (!Array.isArray(stored)) return [];
  /** @type {SavedCurve[]} */
  const kept = [];
  for (const one of stored) {
    const curve = sanitizeCurve(one?.curve);
    if (!curve || !isNumber(one.duration) || !Number.isInteger(one.id) || one.id < 1 || kept.some(({ id }) => id === one.id)) continue;
    kept.push({ id: one.id, duration: refine(one.duration, DURATION_RANGE), curve });
  }
  return kept.slice(0, SAVED_MAX);
}

/** SVG path in a unit box with y flipped, so "up" is progress. @param {Bezier} curve */
export const curvePath = ([x1, y1, x2, y2]) => `M 0 1 C ${x1} ${1 - y1}, ${x2} ${1 - y2}, 1 0`;
