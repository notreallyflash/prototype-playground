import type { MotionSettings, UseId } from "./types";

export const USES: { id: UseId; label: string; what: string }[];
export function valuesFor(settings: MotionSettings): { name: string; what: string; code: string }[];
export function cssFor(use: UseId, settings: MotionSettings): string;
export function scriptFor(settings: MotionSettings): string;
export function tailwindFor(settings: MotionSettings): string;
