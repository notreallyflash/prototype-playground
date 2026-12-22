const DAY = 86_400_000;
const FULL = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * "today", "yesterday", "3 days ago", "2 weeks ago", then "12 Dec 2026".
 * Pure, and `now` comes from the server, so server and client agree.
 */
export function relativeDate(iso: string, now: number): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const days = Math.floor((startOfDay(now) - startOfDay(then)) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 35) {
    const weeks = Math.floor(days / 7);
    return `${weeks} week${weeks === 1 ? "" : "s"} ago`;
  }
  return FULL.format(then);
}

/** For the title attribute: the exact date. */
export function fullDate(iso: string): string {
  const then = Date.parse(iso);
  return Number.isNaN(then) ? "" : FULL.format(then);
}

function startOfDay(ms: number) {
  return Math.floor(ms / DAY) * DAY;
}
