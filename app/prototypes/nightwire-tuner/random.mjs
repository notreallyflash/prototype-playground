// @ts-check
import { DEFAULT_LOOK, PARTS, sanitizeLook } from "../../../components/nightwire/look.mjs";
/** @import { Look, PartId, Shape } from "../../../components/nightwire/look.mjs" */

/** Shapes that suit each other. @type {readonly (readonly Shape[])[]} */
const FAMILIES = [
  ["rectangle", "cut"],
  ["rounded", "round"],
  ["cut", "bevelled"],
  ["slanted", "arrow", "cut"],
  ["hexagon", "bevelled"],
];

/**
 * A usable look. Overdue stays a warm red, and the accent and the medium
 * priority keep away from it and from each other, so the three still read as
 * different things. Components with text share one family of shapes, so a look
 * holds together; blocks and checkboxes get their own. The typeface is left alone.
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
  const pick = (/** @type {readonly Shape[]} */ shapes) => shapes[Math.floor(random() * shapes.length)];
  const family = pickFamily(random);
  const part = (/** @type {PartId} */ id) => {
    const small = id === "check" || id === "block";
    const { min } = PARTS[id].size;
    return {
      shape: pick(small ? PARTS[id].shapes : family),
      corner: small ? between(4, 8) : between(6, 16),
      size: between(min + (small ? 4 : 0), min + 12),
    };
  };
  return sanitizeLook({
    ...DEFAULT_LOOK,
    base: between(0, 360),
    tint: between(0.3, 1.1),
    accent,
    accentChroma: between(0.13, 0.2),
    accentLight: between(0.78, 0.92),
    second,
    alert,
    glow: between(0.2, 0.8),
    grid: between(0.2, 1),
    font: current.font,
    parts: Object.fromEntries(/** @type {PartId[]} */ (Object.keys(PARTS)).map((id) => [id, part(id)])),
  });
}

/** @param {() => number} random */
const pickFamily = (random) => FAMILIES[Math.floor(random() * FAMILIES.length)];
