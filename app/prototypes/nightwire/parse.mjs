// @ts-check
// Reads the quick-add line: "Rotate the API keys fri !high #infra".
// - #word and !high / !medium / !low (or !1 / !2 / !3) count anywhere.
// - A day counts only as the last word left, so "Sun shield order" stays a title.
import { addDays, weekday } from "../../../components/nightwire/dates.mjs";
/** @import { Draft, Priority } from "../../../components/nightwire/types.mjs" */

/** @type {Record<string, Priority>} */
const PRIORITIES = {
  "!1": "high", "!high": "high",
  "!2": "medium", "!medium": "medium", "!med": "medium",
  "!3": "low", "!low": "low",
};
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const SHORT = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** @param {string} text @returns {string | null} a project name as stored, or null if nothing is left */
export function normalizeProject(text) {
  const name = text.trim().replace(/^#/, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 24);
  return name || null;
}

/** @param {string} word @param {string} today @returns {string | null} */
function readDay(word, today) {
  const text = word.toLowerCase();
  if (text === "today") return today;
  if (text === "tomorrow") return addDays(today, 1);
  const index = Math.max(WEEKDAYS.indexOf(text), SHORT.indexOf(text));
  if (index === -1) return null;
  // Always ahead: "fri" typed on a Friday is next week's ("today" says today).
  return addDays(today, (index - weekday(today) + 6) % 7 + 1);
}

/** @param {string} input @param {string} today @returns {Draft} */
export function parseDraft(input, today) {
  /** @type {Draft} */
  const draft = { title: "", project: null, priority: null, due: null };
  /** @type {string[]} */
  const words = [];
  for (const word of input.trim().split(/\s+/).filter(Boolean)) {
    const priority = Object.hasOwn(PRIORITIES, word.toLowerCase()) ? PRIORITIES[word.toLowerCase()] : null;
    // "#42" is an issue number, not a project.
    const project = /^#(?!\d+$)/.test(word) ? normalizeProject(word) : null;
    if (priority) draft.priority = priority;
    else if (project) draft.project = project;
    else words.push(word);
  }

  const due = words.length > 1 ? readDay(words[words.length - 1], today) : null;
  if (due) {
    draft.due = due;
    const before = words[words.length - 2].toLowerCase();
    // "Prepare for Monday" needs its last word to make sense.
    if (before !== "for") words.pop();
    if (words.length > 1 && ["on", "by", "due"].includes(before)) words.pop();
  }
  draft.title = words.join(" ");
  return draft;
}
