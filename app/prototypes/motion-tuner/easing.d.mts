import type { Bezier, EasingPreset, MotionSettings, Range } from "./types";

export function clamp(value: number, range: Pick<Range, "min" | "max">): number;
export function snap(value: number, range: Range): number;
export function refine(value: number, range: Range): number;
export function parseNumber(text: string): number | null;
export function nudgeSize(range: Range, keys: { shiftKey: boolean; altKey: boolean }): number;
export function rangeOf(index: number): Range;
export function setCurvePoint(curve: Bezier, index: number, value: number): Bezier;
export function setHandle(curve: Bezier, handle: 0 | 1, x: number, y: number): Bezier;
export function sameCurve(a: Bezier, b: Bezier): boolean;
export function toCssEasing(curve: Bezier): string;
export function findPreset(curve: Bezier): EasingPreset | undefined;
export function curveName(curve: Bezier): string;
export function randomSettings(random?: () => number): MotionSettings;
export function sanitizeCurve(stored: unknown): Bezier | null;
export function sanitizeSettings(stored: unknown): MotionSettings;
export function curvePath(curve: Bezier): string;
