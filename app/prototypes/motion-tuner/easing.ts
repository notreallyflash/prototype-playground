// Pure logic: no React, no DOM. Safe to unit test.
import {
  DEFAULT_SETTINGS,
  DURATION_RANGE,
  PRESETS,
  RANDOM_DURATION,
  RANDOM_Y,
  X_RANGE,
  Y_RANGE,
} from "./data";
import type { Bezier, EasingPreset, MotionSettings, Range } from "./types";

export function clamp(value: number, { min, max }: Pick<Range, "min" | "max">) {
  return Math.min(max, Math.max(min, value));
}

/** Snap to the range's step and clean up float noise (0.30000000000000004). */
export function snap(value: number, range: Range) {
  const snapped = Math.round(clamp(value, range) / range.step) * range.step;
  return Number(snapped.toFixed(4));
}

export function toCssEasing([x1, y1, x2, y2]: Bezier): string {
  const f = (n: number) => Number(n.toFixed(2)).toString();
  return `cubic-bezier(${f(x1)}, ${f(y1)}, ${f(x2)}, ${f(y2)})`;
}

export function findPreset(curve: Bezier): EasingPreset | undefined {
  return PRESETS.find((p) =>
    p.curve.every((n, i) => Math.abs(n - curve[i]) < 0.005),
  );
}

export function setCurvePoint(curve: Bezier, index: number, value: number): Bezier {
  const next = [...curve] as Bezier;
  next[index] = snap(value, index % 2 === 0 ? X_RANGE : Y_RANGE);
  return next;
}

export function randomSettings(random: () => number = Math.random): MotionSettings {
  const between = ({ min, max }: Pick<Range, "min" | "max">) =>
    min + random() * (max - min);
  return {
    duration: snap(between(RANDOM_DURATION), DURATION_RANGE),
    curve: [
      snap(random(), X_RANGE),
      snap(between(RANDOM_Y), Y_RANGE),
      snap(random(), X_RANGE),
      snap(between(RANDOM_Y), Y_RANGE),
    ],
  };
}

/** Turns stored data (possibly old or corrupt) into valid settings. */
export function sanitizeSettings(stored: unknown): MotionSettings {
  if (typeof stored !== "object" || stored === null) return DEFAULT_SETTINGS;
  const { duration, curve } = stored as Partial<Record<keyof MotionSettings, unknown>>;
  const isNum = (n: unknown): n is number =>
    typeof n === "number" && Number.isFinite(n);

  if (!isNum(duration) || !Array.isArray(curve) || curve.length !== 4 || !curve.every(isNum)) {
    return DEFAULT_SETTINGS;
  }
  return {
    duration: snap(duration, DURATION_RANGE),
    curve: curve.map((n, i) => snap(n, i % 2 === 0 ? X_RANGE : Y_RANGE)) as Bezier,
  };
}

/**
 * SVG path for the curve inside a unit box. y is flipped so "up" is
 * progress. The view box leaves room for y outside [0, 1].
 */
export function curvePath([x1, y1, x2, y2]: Bezier): string {
  return `M 0 1 C ${x1} ${1 - y1}, ${x2} ${1 - y2}, 1 0`;
}
