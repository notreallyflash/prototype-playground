// @ts-check
// Task rules: sorting, grouping, filtering, the week's load, and cleaning up
// whatever was stored. Pure: today and randomness are passed in.
import { addDays, dueLabel, isDay, isOverdue, shortDay } from "../../../components/nightwire/dates.mjs";
import { nextSunday } from "./day-phrase.mjs";
import { normalizeProject } from "./parse.mjs";
/** @import { DayLoad, Filter, Priority, Status, Task } from "../../../components/nightwire/types.mjs" */
/** @import { Group, When } from "./tasks.mjs" */

/** @type {readonly Priority[]} */
export const PRIORITIES = ["high", "medium", "low"];
/** @type {readonly Status[]} */
export const STATUSES = ["todo", "doing", "done"];
export const STRIP_DAYS = 7;
export const TITLE_MAX = 160;

/** getRandomValues, not randomUUID: that one is missing on a plain-HTTP LAN address. */
export function newTaskId(source = globalThis.crypto) {
  return Array.from(source.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Earliest due first, undated last; then priority; then oldest. @param {Task} a @param {Task} b */
export function byUrgency(a, b) {
  if (a.due !== b.due) {
    if (a.due === null) return 1;
    if (b.due === null) return -1;
    return a.due < b.due ? -1 : 1;
  }
  return (
    PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) ||
    a.createdAt.localeCompare(b.createdAt) ||
    a.id.localeCompare(b.id)
  );
}

/** Today also covers open overdue tasks: they need doing now. @param {Task} task @param {string} day @param {string} today */
export const isOnDay = (task, day, today) => task.due === day || (day === today && isOverdue(task, today));

/** @param {Task} task @param {Filter} filter @param {string} today */
export const matches = (task, filter, today) =>
  (filter.project === null || task.project === filter.project) && (filter.day === null || isOnDay(task, filter.day, today));

/** Overdue tasks come first, started or not. @param {readonly Task[]} tasks @param {string} today @returns {Record<Group, Task[]>} */
export function groupTasks(tasks, today) {
  /** @type {Record<Group, Task[]>} */
  const groups = { overdue: [], doing: [], todo: [], done: [] };
  for (const task of [...tasks].sort(byUrgency)) groups[isOverdue(task, today) ? "overdue" : task.status].push(task);
  return groups;
}

/** Open tasks that aren't overdue, by when: today's work apart from the rest. Keeps the order. @param {readonly Task[]} open @param {string} today @returns {Record<When, Task[]>} */
export function splitByDay(open, today) {
  /** @type {Record<When, Task[]>} */
  const split = { today: [], upcoming: [], undated: [] };
  for (const task of open) split[task.due === null ? "undated" : task.due <= today ? "today" : "upcoming"].push(task);
  return split;
}

/**
 * Where a task can go in one press, its own day left out. On a Saturday, tomorrow is next week.
 * @param {string} today @param {string | null} [due]
 */
export function rescheduleDays(today, due = null) {
  const tomorrow = addDays(today, 1);
  const sunday = nextSunday(today);
  return [
    { day: today, label: "Today" },
    { day: tomorrow, label: "Tomorrow" },
    ...(sunday === tomorrow ? [] : [{ day: sunday, label: "Next week" }]),
  ].filter(({ day }) => day !== due);
}

/** "today", "tomorrow" or "Mon 28 Dec", for use inside a sentence. A past day is its date: nothing is moved "to 2 days overdue". @param {string} day @param {string} today */
export const dayInSentence = (day, today) => (day < today ? shortDay(day, today) : dueLabel(day, today).replace(/^To/, "to"));

/**
 * The sample tasks still as shipped, apart from ticking or moving them. One
 * whose words or project were changed is the visitor's own.
 * @param {readonly Task[]} tasks @param {readonly Task[]} samples
 */
export function untouchedSamples(tasks, samples) {
  const shipped = new Map(samples.map((task) => [task.id, task]));
  return tasks.filter((task) => {
    const sample = shipped.get(task.id);
    return sample && sample.title === task.title && sample.notes === task.notes && sample.project === task.project;
  });
}

/** @param {readonly Task[]} tasks @param {string} today @returns {DayLoad[]} */
export function weekLoad(tasks, today) {
  const open = tasks.filter((task) => task.status !== "done").sort(byUrgency);
  return Array.from({ length: STRIP_DAYS }, (_, index) => {
    const day = addDays(today, index);
    return { day, tasks: open.filter((task) => isOnDay(task, day, today)) };
  });
}

/** @param {readonly Task[]} tasks @returns {string[]} */
export function projectsOf(tasks) {
  return [...new Set(tasks.flatMap((task) => task.project ?? []))].sort((a, b) => a.localeCompare(b));
}

/** Replaces tasks with the same id, adds the rest. Also how undo puts tasks back. @param {readonly Task[]} tasks @param {readonly Task[]} changed @returns {Task[]} */
export function upsert(tasks, changed) {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  for (const task of changed) byId.set(task.id, task);
  return [...byId.values()];
}

/** @param {unknown} value @returns {Task | null} */
function sanitizeTask(value) {
  if (typeof value !== "object" || value === null) return null;
  const raw = /** @type {Record<string, unknown>} */ (value);
  const title = typeof raw.title === "string" ? raw.title.trim().slice(0, TITLE_MAX) : "";
  if (!title || typeof raw.id !== "string" || !/^[a-z0-9-]{1,40}$/.test(raw.id)) return null;
  return {
    id: raw.id,
    title,
    notes: typeof raw.notes === "string" ? raw.notes : "",
    project: typeof raw.project === "string" ? normalizeProject(raw.project) : null,
    priority: PRIORITIES.find((priority) => priority === raw.priority) ?? "medium",
    due: isDay(raw.due) ? raw.due : null,
    status: STATUSES.find((status) => status === raw.status) ?? "todo",
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : "",
  };
}

/** Null (nothing usable stored) shows the sample tasks; an empty list stays empty. @param {unknown} stored @returns {Task[] | null} */
export function sanitizeTasks(stored) {
  if (!Array.isArray(stored)) return null;
  return upsert([], stored.flatMap((value) => sanitizeTask(value) ?? []));
}
