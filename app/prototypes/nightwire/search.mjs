// @ts-check
// Finding tasks by their words: any order, any case, accents ignored. Pure.
/** @import { Task } from "../../../components/nightwire/types.mjs" */
/** @import { Piece } from "./search.mjs" */

/** Lower case without accents, and where each character came from. @param {string} text */
function fold(text) {
  let folded = "";
  /** @type {number[]} */
  const from = [];
  for (let index = 0; index < text.length; index++) {
    const plain = text[index].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    folded += plain;
    for (let i = 0; i < plain.length; i++) from.push(index);
  }
  return { folded, from };
}

/** @param {string} query @returns {string[]} */
export const searchTerms = (query) => fold(query).folded.split(/\s+/).filter(Boolean);

/** Every term is in the title, the notes or the project. @param {Task} task @param {readonly string[]} terms */
export function matchesSearch(task, terms) {
  const { folded } = fold([task.title, task.notes, task.project ? `#${task.project}` : ""].join("\n"));
  return terms.every((term) => folded.includes(term));
}

/** The text in pieces, the found ones marked. @param {string} text @param {readonly string[]} terms @returns {Piece[]} */
export function markMatches(text, terms) {
  const { folded, from } = fold(text);
  const hits = new Array(text.length).fill(false);
  for (const term of terms) {
    for (let at = folded.indexOf(term); term && at !== -1; at = folded.indexOf(term, at + term.length)) {
      hits.fill(true, from[at], from[at + term.length - 1] + 1);
    }
  }
  /** @type {Piece[]} */
  const pieces = [];
  for (let index = 0; index < text.length; index++) {
    const last = pieces[pieces.length - 1];
    if (last && last.hit === hits[index]) last.text += text[index];
    else pieces.push({ text: text[index], hit: hits[index] });
  }
  return pieces;
}

const BEFORE = 24;
const LENGTH = 90;

/** The part of the notes a term was found in, when the title and project don't show it. @param {Task} task @param {readonly string[]} terms @returns {string | null} */
export function notesExcerpt(task, terms) {
  const shown = fold(`${task.title}\n#${task.project ?? ""}`).folded;
  const { folded, from } = fold(task.notes);
  const hidden = terms.find((term) => !shown.includes(term) && folded.includes(term));
  if (!hidden) return null;
  const at = from[folded.indexOf(hidden)];
  // From a word's start, unless the word itself is very long.
  const space = task.notes.slice(0, Math.max(0, at - BEFORE)).search(/\s\S*$/);
  const start = at <= BEFORE ? 0 : Math.max(at - 2 * BEFORE, space + 1);
  const text = task.notes.slice(start, start + LENGTH).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${text}${start + LENGTH < task.notes.length ? "…" : ""}`;
}
