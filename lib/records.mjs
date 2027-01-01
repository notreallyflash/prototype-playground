// A prototype's record: RECORD.md in its own folder, beside HOW_IT_WORKS.md.
// HOW_IT_WORKS.md says how the prototype is built; the record says why it
// exists, where it stands and what was decided. Git and Markdown are the
// source of truth: there is no database, no editor in the app, and
// metadata.json keeps its seven keys (D-08). Types: records.d.mts.
//
// The one thing read out of a record by code is its stage, so that the
// gallery can show it. Everything else is read by people.
import { STAGES, isStage } from "./lifecycle.mjs";

export const RECORD_FILE = "RECORD.md";

/** Every record has these sections, in this order, as `## ` headings. */
export const RECORD_SECTIONS = [
  "Purpose",
  "Problem or question",
  "Requested by",
  "Success test",
  "Stage",
  "What exists",
  "Decisions",
  "Guided review",
  "Iterations",
  "Next action",
];

const headings = (source) => [...source.matchAll(/^## +(.+?)\s*$/gm)].map((m) => ({ title: m[1], at: m.index, end: m.index + m[0].length }));

/** The text under a `## ` heading, up to the next one. */
export function recordSection(source, title) {
  const all = headings(source);
  const n = all.findIndex((h) => h.title === title);
  if (n === -1) return null;
  return source.slice(all[n].end, all[n + 1]?.at ?? source.length).trim();
}

/**
 * The stage a record states: the first line under "## Stage", which must be
 * one of the lifecycle's stages and nothing else (bold is allowed).
 * @returns {string | null}
 */
export function recordStage(source) {
  const section = recordSection(source, "Stage");
  if (section === null) return null;
  const first = section.split(/\r?\n/)[0].trim().replace(/^\*\*(.+)\*\*$/, "$1");
  return isStage(first) ? first : null;
}

/** What is wrong with a record, in words; empty when it is sound. */
export function recordProblems(source) {
  const problems = [];
  if (!/^# .+/.test(source)) problems.push("it must start with a title line (# …)");
  const titles = headings(source).map((h) => h.title);
  for (const title of RECORD_SECTIONS) if (!titles.includes(title)) problems.push(`the section "## ${title}" is missing`);
  const known = titles.filter((title) => RECORD_SECTIONS.includes(title));
  if (problems.length === 0 && known.join("|") !== RECORD_SECTIONS.join("|")) problems.push(`its sections must be in this order: ${RECORD_SECTIONS.join(", ")}`);
  if (titles.includes("Stage") && recordStage(source) === null) problems.push(`the first line under "## Stage" must be one of: ${STAGES.join(", ")}`);
  for (const title of RECORD_SECTIONS) if (recordSection(source, title) === "") problems.push(`the section "## ${title}" is empty`);
  const iterations = recordSection(source, "Iterations");
  if (iterations && !/^### \d{4}-\d{2}-\d{2}\b/m.test(iterations)) problems.push('"## Iterations" needs at least one dated entry (### YYYY-MM-DD …)');
  for (const [, date] of (iterations ?? "").matchAll(/^### (\S+)/gm)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) problems.push(`the iteration "${date}" must start with a real date, YYYY-MM-DD`);
  }
  return problems;
}
