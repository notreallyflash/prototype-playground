/** cubic-bezier(x1, y1, x2, y2) control points. */
export type Bezier = [x1: number, y1: number, x2: number, y2: number];

export type MotionSettings = {
  /** Milliseconds. */
  duration: number;
  curve: Bezier;
};

export type EasingPreset = {
  id: string;
  label: string;
  curve: Bezier;
};

export type Range = { min: number; max: number; step: number };
