// The part of `npm run finish` that looks at one prototype and fixes what it
// safely can: its entry number and its updatedAt. Everything takes the
// repository root, so the tests run it in throwaway repositories.
//
// It never touches another prototype, never changes a number that exists,
// and writes nothing at all if it finds a problem it can't fix.
import fs from "node:fs";
import path from "node:path";
import {
  assignNumber,
  checkAgainstPrototypes,
  formatEntry,
  readRegister,
  registerPath,
  serializeRegister,
} from "../../lib/entry-numbers.mjs";
import { inlineText, parseMarkdown } from "../../lib/markdown.mjs";
import { DOC_FILE, discoverPrototypes, prototypesDir } from "../../lib/prototype-discovery.mjs";
import { changedPrototypeSlugs, comparisonCommit, updatedAtIn } from "./git-changes.mjs";

/** Besides metadata.json, which discovery checks. */
const REQUIRED_FILES = ["prototype.tsx", "page.tsx", DOC_FILE];
/** The sections CLAUDE.md asks every HOW_IT_WORKS.md to have. */
const REQUIRED_SECTIONS = ["What It Does", "Architecture", "Key Dependencies", "Component Tree", "Error Handling", "File Structure"];
const FRONTEND_OR_API = ["Frontend", "API", "Frontend / API"];

/** What a HOW_IT_WORKS.md is missing; empty when it is complete. */
export function docProblems(source) {
  if (source.trim() === "") return [`${DOC_FILE} is empty`];
  const headings = new Set(
    parseMarkdown(source)
      .filter((block) => block.type === "heading")
      .map((block) => inlineText(block.content).trim().toLowerCase()),
  );
  const has = (name) => headings.has(name.toLowerCase());
  const missing = REQUIRED_SECTIONS.filter((name) => !has(name));
  if (!FRONTEND_OR_API.some(has)) missing.push("Frontend / API");
  return missing.length > 0 ? [`${DOC_FILE} has no section called: ${missing.join(", ")}`] : [];
}

/**
 * @param {{ root: string, slug: string, base?: string, write: boolean, now?: Date }} options
 *   write false is a dry run: `changes` says what would be done.
 * @returns {{ problems: string[], changes: string[], notes: string[], wrote: boolean }}
 *   Problems are things only a person or agent can fix; with any, nothing is written.
 */
export function prepare({ root, slug, base, write, now = new Date() }) {
  const problems = [];
  const changes = [];
  const notes = [];
  const result = () => ({ problems, changes, notes, wrote: false });

  const { prototypes, errors } = discoverPrototypes(root);
  if (errors.length > 0) {
    problems.push(...errors);
    return result();
  }
  const prototype = prototypes.find((p) => p.slug === slug);
  if (!prototype) {
    const known = prototypes.map((p) => p.slug).join(", ") || "none";
    problems.push(`No prototype "${slug}" in app/prototypes (there: ${known}). Create its folder and metadata.json first.`);
    return result();
  }
  const folder = path.join(prototypesDir(root), slug);
  const where = `app/prototypes/${slug}`;

  for (const file of REQUIRED_FILES) {
    if (!fs.existsSync(path.join(folder, file))) problems.push(`${where}/${file} is missing`);
  }
  if (fs.existsSync(path.join(folder, DOC_FILE))) {
    problems.push(...docProblems(fs.readFileSync(path.join(folder, DOC_FILE), "utf8")).map((p) => `${where}/${p}`));
  }

  // Compared with the last commit, or with where the branch left `base`.
  let commit = null;
  try {
    commit = comparisonCommit(root, base);
  } catch (error) {
    problems.push(error.message);
  }
  const before = commit ? updatedAtIn(root, commit, slug) : null;
  const isNew = before === null;
  if (commit === null && problems.length === 0) notes.push("git history unavailable: can't tell whether files changed, so updatedAt is left as it is");

  // Entry number (D-19): given once, never changed here.
  let register = null;
  try {
    register = readRegister(root);
  } catch (error) {
    problems.push(error.message);
  }
  let nextRegister = null;
  if (register) {
    if (Object.hasOwn(register.entries, slug)) {
      notes.push(`entry number № ${formatEntry(register.entries[slug])}, unchanged`);
    } else if (Object.hasOwn(register.retired, slug)) {
      problems.push(`${slug} was removed with № ${formatEntry(register.retired[slug])}, and a removed prototype's number isn't reused. Give the new prototype another slug.`);
    } else {
      nextRegister = assignNumber(register, slug);
      changes.push(`entry number № ${formatEntry(nextRegister.entries[slug])} given to ${slug}`);
    }
    // Other prototypes without a number, or numbers without a folder, are
    // not this command's to guess, and don't stop this prototype being
    // prepared: two new prototypes would each block the other. The metadata
    // check, later, stops on them.
    notes.push(...checkAgainstPrototypes(nextRegister ?? register, prototypes.map((p) => p.slug)).map((problem) => `still to fix: ${problem}`));
  }

  // Metadata. A new prototype starts private and listed; public is the owner's call.
  const { metadata } = prototype;
  if (isNew && commit !== null && (metadata.hidden !== false || metadata.public !== false)) {
    problems.push(`${where}/metadata.json: a new prototype starts with "hidden": false and "public": false`);
  }
  let nextMetadata = null;
  if (commit !== null && !isNew) {
    if (!changedPrototypeSlugs(root, commit).has(slug)) {
      notes.push("no files changed in its folder, so updatedAt is left as it is");
    } else if (Date.parse(metadata.updatedAt) > Date.parse(before)) {
      notes.push("updatedAt is already newer than before");
    } else {
      // Key order is kept; only updatedAt changes.
      nextMetadata = { ...metadata, updatedAt: now.toISOString() };
      changes.push(`updatedAt bumped to ${nextMetadata.updatedAt}`);
    }
  } else if (isNew && commit !== null) {
    notes.push("new prototype: updatedAt is kept as written");
  }

  if (problems.length > 0 || !write) return result();
  if (nextRegister) fs.writeFileSync(registerPath(root), serializeRegister(nextRegister));
  if (nextMetadata) fs.writeFileSync(path.join(folder, "metadata.json"), JSON.stringify(nextMetadata, null, 2) + "\n");
  return { problems, changes, notes, wrote: Boolean(nextRegister || nextMetadata) };
}
