// @ts-check
/** @import { Doc, History } from "./types" */

export const MAX_STEPS = 100;
/** Changes to one property closer together than this are one step: a drag, not a hundred. */
export const MERGE_MS = 800;
/** @type {History} */
export const NO_HISTORY = { past: [], future: [] };

/**
 * Remembers `doc` as it was before a change.
 * @param {History} history @param {Doc} doc @param {string} label
 * @param {string | null} key what was changed; null never merges
 * @param {number} now ms
 * @returns {History}
 */
export function record({ past }, doc, label, key, now) {
  const last = past.at(-1);
  if (last && key !== null && last.key === key && now - last.at < MERGE_MS) return { past: [...past.slice(0, -1), { ...last, at: now }], future: [] };
  return { past: [...past.slice(1 - MAX_STEPS), { doc, label, key, at: now }], future: [] };
}

/** @param {History} history @param {Doc} current @returns {{ history: History, doc: Doc } | null} */
export function undo({ past, future }, current) {
  const last = past.at(-1);
  if (!last) return null;
  return { doc: last.doc, history: { past: sealed(past.slice(0, -1)), future: [...future, { ...last, doc: current }] } };
}

/** @param {History} history @param {Doc} current @returns {{ history: History, doc: Doc } | null} */
export function redo({ past, future }, current) {
  const next = future.at(-1);
  if (!next) return null;
  return { doc: next.doc, history: { past: [...past, { ...next, doc: current, key: null }], future: future.slice(0, -1) } };
}

/** The next change must not merge into a step that was just gone back to. @param {History["past"]} past */
const sealed = (past) => past.map((entry, index) => (index === past.length - 1 ? { ...entry, key: null } : entry));
