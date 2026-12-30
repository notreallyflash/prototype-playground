// @ts-check
// GBP and en-GB formatting, in one place (plan §7). Money is integer pence.
/** @import { Unit } from "./types.mjs" */
import { TIME_ZONE } from "./data.mjs";

const pounds = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const wholePounds = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: 0, maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: TIME_ZONE });
const dayTime = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
const integer = new Intl.NumberFormat("en-GB");

/**
 * "£2.35"; with `whole`, rounded to pounds: "£12,480".
 * @param {number} pence
 * @param {{ whole?: boolean }} [options]
 */
export function formatMoney(pence, { whole = false } = {}) {
  return (whole ? wholePounds : pounds).format(pence / 100);
}

/**
 * Text as it is saved: no space around it, one space inside. The server and the
 * forms both use this, so neither takes the other's tidying for a change.
 * @param {string} text
 */
export const cleanText = (text) => text.trim().replace(/\s+/g, " ");
/** @param {string} sku */
export const cleanSku = (sku) => sku.trim().toUpperCase();

/**
 * Pounds and pence as typed ("2.35", "£1,200", "0.5") to pence, or null when
 * it isn't an amount: negative, more than two decimals, or not a number.
 * @param {string} text
 * @returns {number | null}
 */
export function parsePounds(text) {
  const cleaned = text.trim().replace(/^£/, "").replace(/,(?=\d{3}(\D|$))/g, "");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const pence = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(pence) ? pence : null;
}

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

/**
 * Pence as an editable amount: 235 → "2.35".
 * @param {number} pence
 */
export function penceToInput(pence) {
  return (pence / 100).toFixed(2);
}

/** "21 Dec" (Kuwait) @param {string} iso */
export function formatDay(iso) {
  return day.format(new Date(iso));
}

/** "21 Dec, 14:05" (Kuwait) @param {string} iso */
export function formatDayTime(iso) {
  return dayTime.format(new Date(iso));
}

/** "1,240" @param {number} n */
export function formatNumber(n) {
  return integer.format(n);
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
