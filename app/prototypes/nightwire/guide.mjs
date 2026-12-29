// @ts-check
// The first-visit guide: which of its steps were tried, and whether it was closed.
/** @import { Guide } from "./guide.mjs" */

export const STEPS = /** @type {const} */ (["add", "day", "move"]);
/** @type {Guide} */
export const NEW_GUIDE = { tried: [], closed: false };

/** @param {unknown} stored @returns {Guide} */
export function sanitizeGuide(stored) {
  if (typeof stored !== "object" || stored === null) return NEW_GUIDE;
  const { tried, closed } = /** @type {Record<string, unknown>} */ (stored);
  return { tried: STEPS.filter((step) => Array.isArray(tried) && tried.includes(step)), closed: closed === true };
}
