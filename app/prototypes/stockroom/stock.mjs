// @ts-check
// The stock rules (plan §3). Pure: every function takes the clock as input.
/** @import { Movement, Overview, Product, ProductView, StockStatus } from "./types.mjs" */
import { COVER_DAYS, DAY_MS, LEAD_TIME_DAYS, SERIES_DAYS, USAGE_WINDOW_DAYS } from "./data.mjs";
import { region } from "../../../lib/region.mjs";

const USAGE_REASONS = new Set(["order", "internal-use"]);

/**
 * The level is always the sum of the movements; there is no other way to set it.
 * @param {readonly Movement[]} movements
 */
export function levelOf(movements) {
  let level = 0;
  for (const m of movements) level += m.quantity;
  return level;
}

/**
 * Average units shipped per day over the last 30 days, or null when nothing
 * was shipped. Adjustments aren't demand: a write-off isn't usage.
 * @param {readonly Movement[]} movements  one product's
 * @param {number} now  ms
 * @returns {number | null}
 */
export function dailyUsage(movements, now) {
  const since = now - USAGE_WINDOW_DAYS * DAY_MS;
  let shipped = 0;
  for (const m of movements) {
    const at = Date.parse(m.at);
    if (USAGE_REASONS.has(m.reason) && at > since && at <= now) shipped -= m.quantity;
  }
  return shipped > 0 ? shipped / USAGE_WINDOW_DAYS : null;
}

/**
 * @param {number} level
 * @param {number | null} usage
 * @returns {number | null}
 */
export function daysLeft(level, usage) {
  if (level <= 0) return 0;
  if (usage === null) return null;
  return Math.floor(level / usage);
}

/**
 * @param {number} level
 * @param {number} reorderPoint
 * @param {number | null} days
 * @returns {StockStatus}
 */
export function statusOf(level, reorderPoint, days) {
  if (level <= 0) return "out";
  if (level <= reorderPoint || (days !== null && days <= LEAD_TIME_DAYS)) return "low";
  return "in-stock";
}

/**
 * Enough for a month of usage, and never below twice the reorder point.
 * Zero unless the product is low or out.
 * @param {number} level
 * @param {number} reorderPoint
 * @param {number | null} usage
 * @param {StockStatus} status
 */
export function suggestedReorder(level, reorderPoint, usage, status) {
  if (status === "in-stock") return 0;
  const target = Math.max(2 * reorderPoint, Math.ceil((usage ?? 0) * COVER_DAYS));
  return Math.max(0, Math.ceil(target - level));
}

/**
 * @param {Product} product
 * @param {readonly Movement[]} movements  this product's, oldest first
 * @param {number} now  ms
 * @returns {ProductView}
 */
export function viewOf(product, movements, now) {
  const level = levelOf(movements);
  const usage = dailyUsage(movements, now);
  const days = daysLeft(level, usage);
  const status = statusOf(level, product.reorderPoint, days);
  return {
    ...product,
    level,
    status,
    dailyUsage: usage,
    daysLeft: days,
    suggestedReorder: suggestedReorder(level, product.reorderPoint, usage, status),
    stockValue: Math.max(0, level) * product.unitCost,
    lastMovementAt: movements.length > 0 ? movements[movements.length - 1].at : null,
  };
}

/** Midnight in Kuwait at or before `ms`. @param {number} ms */
export function startOfDay(ms) {
  return region.startOfDay(region.dayOf(ms));
}

/**
 * The level at the end of each of the last 30 days in Kuwait, today last (today's
 * point is the level now).
 * @param {readonly Movement[]} movements  one product's
 * @param {number} now  ms
 * @returns {number[]}
 */
export function seriesOf(movements, now) {
  const today = startOfDay(now);
  const ends = Array.from({ length: SERIES_DAYS }, (_, i) => today + (i - SERIES_DAYS + 2) * DAY_MS);
  const points = new Array(SERIES_DAYS).fill(0);
  for (const m of movements) {
    const at = Date.parse(m.at);
    for (let i = 0; i < SERIES_DAYS; i++) if (at < ends[i]) points[i] += m.quantity;
  }
  return points;
}

/**
 * @param {readonly ProductView[]} views
 * @param {readonly Movement[]} movements  all of them
 * @param {number} now  ms
 * @returns {Overview}
 */
export function overviewOf(views, movements, now) {
  const since = now - 7 * DAY_MS;
  let movementsThisWeek = 0;
  for (const m of movements) if (Date.parse(m.at) > since) movementsThisWeek++;
  return {
    attention: views.filter((v) => v.status !== "in-stock").length,
    stockValue: views.reduce((sum, v) => sum + v.stockValue, 0),
    movementsThisWeek,
  };
}
