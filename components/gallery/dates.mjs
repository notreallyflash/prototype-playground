// @ts-check
// When a prototype was last updated, as the gallery's cards say it.
import { region } from "../../lib/region.mjs";

const DAY = 86_400_000;

/** "31 Dec 2026", in Kuwait @param {number} ms */
const full = (ms) => region.formatInstant(ms, { day: "numeric", month: "short", year: "numeric" });

/**
 * "today", "yesterday", "3 days ago", "2 weeks ago", then "31 Dec 2026". Days
 * are Kuwait's. Pure, and `now` comes from the server, so server and client agree.
 * @param {string} iso @param {number} now
 */
export function relativeDate(iso, now) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const days = Math.round((Date.parse(region.dayOf(now)) - Date.parse(region.dayOf(then))) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 35) {
    const weeks = Math.floor(days / 7);
    return `${weeks} week${weeks === 1 ? "" : "s"} ago`;
  }
  return full(then);
}

/** For the title attribute: the exact date. @param {string} iso */
export function fullDate(iso) {
  const then = Date.parse(iso);
  return Number.isNaN(then) ? "" : full(then);
}
