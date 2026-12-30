// @ts-check
// Money, dates and quantities as text, in one place (plan §7). Money is integer
// fils: 1,000 to the dinar.
/** @import { Unit } from "./types.mjs" */
import { region } from "../../../lib/region.mjs";

export const { formatMoney, formatNumber, moneyInput, parseMoney } = region;

/**
 * Text as it is saved: no space around it, one space inside. The server and the
 * forms both use this, so neither takes the other's tidying for a change.
 * @param {string} text
 */
export const cleanText = (text) => text.trim().replace(/\s+/g, " ");
/** @param {string} sku */
export const cleanSku = (sku) => sku.trim().toUpperCase();

/**
 * A whole number as typed ("1200", "1,200"), or null.
 * @param {string} text
 * @param {number} max
 * @returns {number | null}
 */
export function parseWhole(text, max) {
  const typed = text.trim();
  if (!/^(\d+|\d{1,3}(,\d{3})+)$/.test(typed)) return null;
  const n = Number(typed.replaceAll(",", ""));
  return n <= max ? n : null;
}

/** "21 Dec" (Kuwait) @param {string} iso */
export function formatDay(iso) {
  return region.formatInstant(iso, { day: "numeric", month: "short" });
}

/** "21 Dec, 14:05" (Kuwait) @param {string} iso */
export function formatDayTime(iso) {
  return region.formatInstant(iso, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** @type {Record<Unit, [string, string]>} */
const UNIT_WORDS = {
  each: ["", ""],
  box: ["box", "boxes"],
  pack: ["pack", "packs"],
  kg: ["kg", "kg"],
  litre: ["litre", "litres"],
  metre: ["metre", "metres"],
};

/**
 * The word after a number of units: "boxes", or nothing for "each".
 * @param {number} n
 * @param {Unit} unit
 */
export function unitWord(n, unit) {
  return UNIT_WORDS[unit][Math.abs(n) === 1 ? 0 : 1];
}

/**
 * A quantity with its unit, read as words: "41 boxes", "1 litre", "12".
 * @param {number} n
 * @param {Unit} unit
 */
export function formatQuantity(n, unit) {
  const word = unitWord(n, unit);
  return word ? `${formatNumber(n)} ${word}` : formatNumber(n);
}

/**
 * The unit's name for a form: "each", "box"...
 * @param {Unit} unit
 */
export function unitLabel(unit) {
  return unit === "each" ? "Each" : unit === "kg" ? "kg" : UNIT_WORDS[unit][0][0].toUpperCase() + UNIT_WORDS[unit][0].slice(1);
}
