// @ts-check
// Calendar-day arithmetic on "YYYY-MM-DD" keys. All in UTC, so a clock change
// never makes a day 23 or 25 hours long. Only dayKey() reads local time.

/** @import { Task } from "./types.mjs" */

const DAY_MS = 86_400_000;

/** @param {Date} date @returns {string} the local calendar day */
export function dayKey(date) {
  const pad = (/** @type {number} */ n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** @param {string} day */
const toMs = (day) => Date.parse(`${day}T00:00:00Z`);

/** @param {unknown} value @returns {value is string} a real day, so not 2026-02-30 */
export function isDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = toMs(value);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

/** @param {string} day @param {number} count @returns {string} */
export function addDays(day, count) {
  return new Date(toMs(day) + count * DAY_MS).toISOString().slice(0, 10);
}

/** @param {string} from @param {string} to @returns {number} whole days, negative if `to` is earlier */
export function daysBetween(from, to) {
  return Math.round((toMs(to) - toMs(from)) / DAY_MS);
}

/** @param {string} day @returns {number} 0 is Sunday */
export function weekday(day) {
  return new Date(toMs(day)).getUTCDay();
}

/** @param {string} day @param {Intl.DateTimeFormatOptions} options */
const format = (day, options) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(toMs(day));

/** @param {string} day e.g. "Fri" */
export const shortWeekday = (day) => format(day, { weekday: "short" });
/** @param {string} day e.g. "25" */
export const dayOfMonth = (day) => format(day, { day: "numeric" });
/** @param {string} day e.g. "Friday 25 December" */
export const longDay = (day) => format(day, { weekday: "long", day: "numeric", month: "long" }).replace(",", "");

/** @param {string} day @param {string} today @returns {string} e.g. "Fri 25 Dec"; with the year when the day is far off */
export const shortDay = (day, today) =>
  format(day, { weekday: "short", day: "numeric", month: "short", ...(Math.abs(daysBetween(today, day)) >= 300 && { year: "numeric" }) }).replace(",", "");

/** @param {string} day @param {string} today @returns {string} e.g. "2 days overdue", "Tomorrow", "Fri 25 Dec" */
export function dueLabel(day, today) {
  const distance = daysBetween(today, day);
  if (distance === 0) return "Today";
  if (distance === 1) return "Tomorrow";
  if (distance < 0) return distance === -1 ? "1 day overdue" : `${-distance} days overdue`;
  return shortDay(day, today);
}

/** @param {Task} task @param {string} today */
export const isOverdue = (task, today) => task.status !== "done" && task.due !== null && task.due < today;
