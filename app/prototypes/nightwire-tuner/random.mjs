// @ts-check
import { DEFAULT_LOOK, sanitizeLook } from "../../../components/nightwire/look.mjs";
/** @import { Look } from "../../../components/nightwire/look.mjs" */

/**
 * A usable look. Overdue stays a warm red, and the accent and the medium
 * priority keep away from it and from each other, so the three still read as
 * different things. The typeface is left alone.
 * @param {Look} current
 * @param {() => number} [random]
 * @returns {Look}
 */
export function randomLook(current, random = Math.random) {
  const between = (/** @type {number} */ min, /** @type {number} */ max) => min + random() * (max - min);
  const alert = between(5, 30);
  const accent = between(80, 330);
  // On whichever side of the accent has more room before the red.
  const second = accent > 205 ? accent - between(60, 110) : accent + between(60, 110);
  const round = random() < 0.35;
  return sanitizeLook({
    ...DEFAULT_LOOK,
    base: between(0, 360),
    tint: between(0.3, 1.1),
    accent,
    accentChroma: between(0.13, 0.2),
    accentLight: between(0.78, 0.92),
    second,
    alert,
    cut: round ? 0 : between(4, 16),
    radius: round ? between(4, 12) : 0,
    row: between(50, 66),
    glow: between(0.2, 0.8),
    grid: between(0.2, 1),
    font: current.font,
  });
}
