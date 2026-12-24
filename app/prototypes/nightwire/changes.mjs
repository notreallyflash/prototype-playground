// @ts-check
// Edits and undo as sets of changed fields, so neither writes over a change
// made meanwhile, here or in another tab. Pure.
import { isDay } from "../../../components/nightwire/dates.mjs";
import { normalizeProject } from "./parse.mjs";
/** @import { Task } from "../../../components/nightwire/types.mjs" */
/** @import { Change, TaskDraft } from "./changes.mjs" */

/** @param {Task} task @returns {TaskDraft} */
export const toDraft = ({ title, notes, project, priority, due, status }) => ({
  title, notes, project: project ?? "", priority, due: due ?? "", status,
});

/** The fields of `to` that differ from `from`. @param {Task} from @param {Task} to @returns {Partial<Task>} */
export function changedFields(from, to) {
  const keys = /** @type {(keyof Task)[]} */ (Object.keys(to));
  return Object.fromEntries(keys.filter((key) => from[key] !== to[key]).map((key) => [key, to[key]]));
}

/** What the form would change. An untouched field is never a change. @param {Task} task @param {TaskDraft} draft @returns {Partial<Task>} */
export function draftChanges(task, draft) {
  const start = toDraft(task);
  return changedFields(task, {
    ...task,
    title: draft.title.trim(),
    notes: draft.notes === start.notes ? task.notes : draft.notes.trim(),
    project: draft.project === start.project ? task.project : normalizeProject(draft.project),
    priority: draft.priority,
    due: isDay(draft.due) ? draft.due : null,
    status: draft.status,
  });
}

/**
 * Applies changed fields to the task as it is now. If it was deleted
 * meanwhile, it comes back as it was opened, with the edit.
 * @param {readonly Task[]} tasks @param {Task} opened @param {Partial<Task>} fields
 * @returns {{ tasks: Task[], change: Change, task: Task }}
 */
export function applyEdit(tasks, opened, fields) {
  const before = tasks.find(({ id }) => id === opened.id) ?? null;
  const task = { ...(before ?? opened), ...fields };
  return {
    tasks: before ? tasks.map((other) => (other === before ? task : other)) : [...tasks, task],
    change: { before: before ?? opened, after: task },
    task,
  };
}

/**
 * Takes changes back: a removed task returns, and a changed field gets its old
 * value unless it has changed again since. Returns the same list if nothing is
 * left to undo.
 * @param {Task[]} tasks @param {readonly Change[]} changes @returns {Task[]}
 */
export function undoChanges(tasks, changes) {
  let next = tasks;
  for (const { before, after } of changes) {
    const current = next.find(({ id }) => id === before.id);
    if (!after) {
      if (!current) next = [...next, before];
    } else if (current) {
      const old = Object.fromEntries(Object.entries(changedFields(after, before)).filter(([key]) => {
        const field = /** @type {keyof Task} */ (key);
        return current[field] === after[field];
      }));
      if (Object.keys(old).length > 0) next = next.map((task) => (task === current ? { ...task, ...old } : task));
    }
  }
  return next;
}
