export type FontId = "chakra" | "sans" | "mono";
export type PartId = "row" | "button" | "field" | "chip" | "option" | "check" | "block";
export type Shape = "rectangle" | "rounded" | "round" | "cut" | "bevelled" | "slanted" | "arrow" | "hexagon" | "triangle";

/** One component's form. `corner` and `size` (its height) are in px. */
export type Part = { shape: Shape; corner: number; size: number };

/** Every adjustable value of Nightwire's design system. */
export type Look = {
  /** hue of grounds, text and lines, 0–360 */
  base: number;
  /** how coloured the grounds are; 0 is grey, 1 as shipped */
  tint: number;
  accent: number;
  accentChroma: number;
  accentLight: number;
  /** hue of medium priority */
  second: number;
  /** hue of overdue and delete */
  alert: number;
  glow: number;
  grid: number;
  font: FontId;
  parts: Record<PartId, Part>;
};

export type LookNumber = Exclude<keyof Look, "font" | "parts">;
export type Range = { min: number; max: number; step: number };

export const DEFAULT_LOOK: Look;
export const RANGES: Record<LookNumber, Range>;
export const CORNER_RANGE: Range;
export const FONTS: Record<FontId, string>;
/** each component's allowed shapes and heights */
export const PARTS: Record<PartId, { shapes: readonly Shape[]; size: Range }>;
export function hasCorner(shape: Shape): boolean;
export function clipPath(shape: Shape, corner: number): string;
export function cornerRadius(shape: Shape, corner: number): string;
export function sanitizeLook(stored: unknown): Look;
export function toVars(look: Look): Record<`--nw-${string}`, string>;
