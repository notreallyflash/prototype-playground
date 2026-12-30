/** cubic-bezier(x1, y1, x2, y2) control points. */
export type Bezier = [x1: number, y1: number, x2: number, y2: number];

export type MotionSettings = {
  /** Milliseconds. */
  duration: number;
  curve: Bezier;
};

/** A curve the user kept. Its number is its name. */
export type SavedCurve = MotionSettings & { id: number };

export type EasingPreset = {
  id: string;
  label: string;
  curve: Bezier;
  /** The few to start from: a plain name, and what it suits. */
  feel?: { name: string; use: string };
};

/** Where the tuned easing is shown in use, as code. */
export type UseId = "button" | "card" | "dialog" | "page";

export type PresetGroup = { label: string; presets: EasingPreset[] };

export type Range = {
  min: number;
  max: number;
  /** What a slider or a dragged handle snaps to. */
  step: number;
  /** The finest value that can be typed or nudged to. */
  precision: number;
};
