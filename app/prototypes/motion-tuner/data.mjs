// @ts-check
// Plain JavaScript, so the unit tests can import it in Node.
/** @import { MotionSettings, PresetGroup, Range } from "./types" */

export const SETTINGS_KEY = "motion-tuner:settings";
export const COMPARE_KEY = "motion-tuner:compare";
export const SAVED_KEY = "motion-tuner:saved";
export const SAVED_MAX = 12;

/** Grouped by the job a curve does. @type {PresetGroup[]} */
export const PRESET_GROUPS = [
  {
    label: "CSS keywords",
    presets: [
      { id: "linear", label: "Linear", curve: [0, 0, 1, 1], feel: { name: "Steady", use: "Spinners" } },
      { id: "ease", label: "Ease", curve: [0.25, 0.1, 0.25, 1], feel: { name: "Default", use: "Browser's own" } },
      { id: "ease-in", label: "Ease in", curve: [0.42, 0, 1, 1] },
      { id: "ease-out", label: "Ease out", curve: [0, 0, 0.58, 1] },
      { id: "ease-in-out", label: "Ease in-out", curve: [0.42, 0, 0.58, 1] },
    ],
  },
  {
    label: "Enter: fast, then settles",
    presets: [
      { id: "out-cubic", label: "Out cubic", curve: [0.33, 1, 0.68, 1] },
      { id: "out-quart", label: "Out quart", curve: [0.25, 1, 0.5, 1], feel: { name: "Settle in", use: "Appearing" } },
      { id: "out-expo", label: "Out expo", curve: [0.16, 1, 0.3, 1] },
    ],
  },
  {
    label: "Exit: slow, then leaves",
    presets: [
      { id: "in-cubic", label: "In cubic", curve: [0.32, 0, 0.67, 0], feel: { name: "Rush off", use: "Leaving" } },
      { id: "in-quart", label: "In quart", curve: [0.5, 0, 0.75, 0] },
      { id: "in-expo", label: "In expo", curve: [0.7, 0, 0.84, 0] },
    ],
  },
  {
    label: "Move: eases both ends",
    presets: [
      { id: "in-out-sine", label: "In-out sine", curve: [0.37, 0, 0.63, 1] },
      { id: "in-out-cubic", label: "In-out cubic", curve: [0.65, 0, 0.35, 1], feel: { name: "Glide", use: "Moving across" } },
      { id: "in-out-quart", label: "In-out quart", curve: [0.76, 0, 0.24, 1] },
    ],
  },
  {
    label: "Overshoot: passes the ends",
    presets: [
      { id: "in-back", label: "In back", curve: [0.6, -0.28, 0.735, 0.045] },
      { id: "out-back", label: "Out back", curve: [0.175, 0.885, 0.32, 1.275], feel: { name: "Pop", use: "Playful details" } },
      { id: "in-out-back", label: "In-out back", curve: [0.68, -0.5, 0.32, 1.5] },
    ],
  },
];

/** The order they are offered in. */
export const FEEL_ORDER = ["out-quart", "in-cubic", "in-out-cubic", "out-back", "linear", "ease"];

/** @type {MotionSettings} */
export const DEFAULT_SETTINGS = { duration: 500, curve: [0.25, 1, 0.5, 1] };

/** @type {Range} */
export const DURATION_RANGE = { min: 100, max: 3000, step: 50, precision: 1 };
/** CSS requires x in [0, 1]. @type {Range} */
export const X_RANGE = { min: 0, max: 1, step: 0.01, precision: 0.001 };
/** Manual y may leave [0, 1] for anticipation and overshoot. @type {Range} */
export const Y_RANGE = { min: -0.5, max: 1.5, step: 0.01, precision: 0.001 };

/**
 * Randomize keeps every control point inside [0, 1]. A cubic bézier stays
 * inside the hull of its points, so random curves never overshoot.
 */
export const RANDOM_DURATION = { min: 200, max: 1600 };
export const RANDOM_Y = { min: 0, max: 1 };
