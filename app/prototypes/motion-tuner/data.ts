import type { EasingPreset, MotionSettings, Range } from "./types";

export const STORAGE_KEY = "motion-tuner:settings";

export const PRESETS: EasingPreset[] = [
  { id: "linear", label: "Linear", curve: [0, 0, 1, 1] },
  { id: "ease", label: "Ease", curve: [0.25, 0.1, 0.25, 1] },
  { id: "ease-in", label: "Ease in", curve: [0.42, 0, 1, 1] },
  { id: "ease-out", label: "Ease out", curve: [0, 0, 0.58, 1] },
  { id: "ease-in-out", label: "Ease in-out", curve: [0.42, 0, 0.58, 1] },
  { id: "out-quart", label: "Out quart", curve: [0.25, 1, 0.5, 1] },
  { id: "out-expo", label: "Out expo", curve: [0.16, 1, 0.3, 1] },
  { id: "in-out-cubic", label: "In-out cubic", curve: [0.65, 0, 0.35, 1] },
];

export const DEFAULT_SETTINGS: MotionSettings = {
  duration: 800,
  curve: [0.25, 1, 0.5, 1],
};

export const DURATION_RANGE: Range = { min: 100, max: 3000, step: 50 };
/** CSS requires x in [0, 1]. */
export const X_RANGE: Range = { min: 0, max: 1, step: 0.01 };
/** Manual y may leave [0, 1] to explore anticipation and overshoot. */
export const Y_RANGE: Range = { min: -0.5, max: 1.5, step: 0.01 };

/**
 * Randomize keeps every control point inside [0, 1]. A cubic bézier stays
 * inside the hull of its points, so random curves never overshoot.
 */
export const RANDOM_DURATION: Pick<Range, "min" | "max"> = { min: 200, max: 1600 };
export const RANDOM_Y: Pick<Range, "min" | "max"> = { min: 0, max: 1 };
// Temporary: proves CI rejects an edit without a new updatedAt.
