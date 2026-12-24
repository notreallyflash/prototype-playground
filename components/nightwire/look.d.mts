export type FontId = "chakra" | "sans" | "mono";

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
  /** px */
  cut: number;
  /** px */
  radius: number;
  /** px, the least a task's text takes */
  row: number;
  glow: number;
  grid: number;
  font: FontId;
};

export type LookNumber = Exclude<keyof Look, "font">;
export type Range = { min: number; max: number; step: number };

export const DEFAULT_LOOK: Look;
export const RANGES: Record<LookNumber, Range>;
export const FONTS: Record<FontId, string>;
export function sanitizeLook(stored: unknown): Look;
export function toVars(look: Look): Record<`--nw-${string}`, string>;
