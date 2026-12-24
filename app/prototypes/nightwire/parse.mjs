// @ts-check
// Reads the quick-add line: "Rotate the API keys fri !high #infra".
// - #word and !high / !medium / !low (or !1 / !2 / !3) count anywhere; the
//   last of each kind wins and earlier ones stay in the title.
// - A day counts only at the end (day-phrase.mjs).
// Everything found can be switched off, and its words go back where they were.
import { findDay } from "./day-phrase.mjs";
/** @import { Filter, Priority } from "../../../components/nightwire/types.mjs" */
/** @import { Choices, Found, Line } from "./parse.mjs" */

/** @type {Record<string, Priority>} */
const PRIORITIES = {
  "!1": "high", "!high": "high",
  "!2": "medium", "!medium": "medium", "!med": "medium",
  "!3": "low", "!low": "low",
};

/** @param {string} text @returns {string | null} a project name as stored, or null if nothing is left */
export function normalizeProject(text) {
  const name = text.trim().replace(/^#/, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 24);
  return name || null;
}

/** @param {string} word */
const readPriority = (word) => (Object.hasOwn(PRIORITIES, word.toLowerCase()) ? PRIORITIES[word.toLowerCase()] : null);
/** "#42" is an issue number, not a project. @param {string} word */
const readProject = (word) => (/^#(?!\d+$)/.test(word) ? normalizeProject(word) : null);

/**
 * @param {string} input
 * @param {string} today
 * @param {Choices} [choices] what the visitor switched on or off, by key
 * @param {Filter} [filter] a new task takes the active filters, unless the line says otherwise
 * @returns {Line}
 */
export function parseLine(input, today, choices = {}, filter = { day: null, project: null }) {
  const words = input.trim().split(/\s+/).filter(Boolean);
  /** @type {Found[]} */
  const found = [];
  /** @type {Set<number>} */
  const taken = new Set();
  const applied = (/** @type {string} */ key, /** @type {boolean} */ byDefault) => (Object.hasOwn(choices, key) ? choices[key] : byDefault);

  const marks = words.map((word) => readPriority(word) !== null || readProject(word) !== null);
  // The day is read as if the marks weren't there: "Call Sam fri !high".
  const plain = words.flatMap((_, index) => (marks[index] ? [] : [index]));
  const day = findDay(plain.map((index) => words[index]), today);
  if (day) {
    const own = plain.slice(day.start, day.end);
    const text = own.map((index) => words[index]).join(" ");
    const key = `due:${text.toLowerCase()}`;
    const on = applied(key, day.sure);
    found.push({ key, kind: "due", value: day.due, text, applied: on });
    if (on && !day.keep) own.forEach((index) => taken.add(index));
  }

  for (const [kind, read] of /** @type {const} */ ([["priority", readPriority], ["project", readProject]])) {
    const index = words.findLastIndex((word) => read(word) !== null);
    if (index === -1) continue;
    const key = `${kind}:${words[index].toLowerCase()}`;
    const on = applied(key, true);
    found.push(/** @type {Found} */ ({ key, kind, value: read(words[index]), text: words[index], applied: on }));
    if (on) taken.add(index);
  }

  const has = (/** @type {Found["kind"]} */ kind) => found.some((item) => item.kind === kind && item.applied);
  if (filter.day && !has("due")) found.push({ key: "filter:due", kind: "due", value: filter.day, text: null, applied: applied("filter:due", true) });
  if (filter.project && !has("project")) found.push({ key: "filter:project", kind: "project", value: filter.project, text: null, applied: applied("filter:project", true) });

  const value = (/** @type {Found["kind"]} */ kind) => found.find((item) => item.kind === kind && item.applied)?.value ?? null;
  return {
    title: words.filter((_, index) => !taken.has(index)).join(" "),
    due: value("due"),
    priority: /** @type {Priority | null} */ (value("priority")),
    project: value("project"),
    found,
  };
}
