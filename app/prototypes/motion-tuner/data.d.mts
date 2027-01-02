import type { MotionSettings, PresetGroup, Range } from "./types";

export const SETTINGS_KEY: string;
export const COMPARE_KEY: string;
export const SAVED_KEY: string;
export const SAVED_MAX: number;
export const PRESET_GROUPS: PresetGroup[];
export const FEEL_ORDER: string[];
export const DEFAULT_SETTINGS: MotionSettings;
export const DURATION_RANGE: Range;
export const X_RANGE: Range;
export const Y_RANGE: Range;
export const RANDOM_DURATION: Pick<Range, "min" | "max">;
export const RANDOM_Y: Pick<Range, "min" | "max">;
