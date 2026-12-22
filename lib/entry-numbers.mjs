// Permanent entry numbers (№ 001, № 002…), D-19. The register is a committed
// file, lib/entry-numbers.json: a number is given once, when a prototype is
// added, and never changes or comes back. Removed prototypes keep theirs under
// "retired". `npm run number` edits it; `check:metadata` validates it and
// compares it with the base branch.
//
// Private: only getPrototypes() (signed in) reads it. Public pages never do,
// so gaps between public numbers can't reveal how many private ones exist.
import fs from "node:fs";
import path from "node:path";

export const REGISTER_FILE = path.join("lib", "entry-numbers.json");
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const KEYS = ["next", "entries", "retired"];

/** @param {string} root */
export function registerPath(root) {
  return path.join(root, REGISTER_FILE);
}

const isNumber = (n) => Number.isSafeInteger(n) && n >= 1;

/**
 * Checks the register's own shape: keys, slugs, numbers, uniqueness, `next`.
 * @returns {{ register: Register | null, errors: string[] }}
 */
export function parseRegister(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return { register: null, errors: [`${REGISTER_FILE}: not valid JSON (${error.message})`] };
  }
  const errors = [];
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { register: null, errors: [`${REGISTER_FILE}: must be an object with "next", "entries" and "retired"`] };
  }
  for (const key of Object.keys(data)) if (!KEYS.includes(key)) errors.push(`${REGISTER_FILE}: unknown key "${key}"`);
  if (!isNumber(data.next)) errors.push(`${REGISTER_FILE}: "next" must be a whole number of at least 1`);
  const seen = new Map();
  for (const group of ["entries", "retired"]) {
    const map = data[group];
    if (typeof map !== "object" || map === null || Array.isArray(map)) {
      errors.push(`${REGISTER_FILE}: "${group}" must be an object of slug: number`);
      continue;
    }
    for (const [slug, number] of Object.entries(map)) {
      if (!SLUG.test(slug)) errors.push(`${REGISTER_FILE}: "${slug}" in ${group} is not a kebab-case slug`);
      if (!isNumber(number)) {
        errors.push(`${REGISTER_FILE}: ${slug} in ${group} must have a whole number of at least 1`);
        continue;
      }
      if (seen.has(number)) errors.push(`${REGISTER_FILE}: № ${formatEntry(number)} is given to both ${seen.get(number)} and ${slug}`);
      else seen.set(number, slug);
      if (isNumber(data.next) && number >= data.next) errors.push(`${REGISTER_FILE}: ${slug} has № ${formatEntry(number)}, but "next" is ${data.next}; "next" must be higher than every number`);
    }
  }
  for (const slug of Object.keys(data.entries ?? {})) {
    if (Object.hasOwn(data.retired ?? {}, slug)) errors.push(`${REGISTER_FILE}: ${slug} is in both entries and retired`);
  }
  return errors.length > 0 ? { register: null, errors } : { register: data, errors };
}

/** Every prototype has a number, and every entry is a prototype. */
export function checkAgainstPrototypes(register, slugs) {
  const errors = [];
  const folders = new Set(slugs);
  for (const slug of slugs) {
    if (!Object.hasOwn(register.entries, slug)) {
      errors.push(`app/prototypes/${slug}: has no entry number (run: npm run number -- ${slug})`);
    }
  }
  for (const slug of Object.keys(register.entries)) {
    if (!folders.has(slug)) {
      errors.push(`${REGISTER_FILE}: ${slug} has a number but no prototype folder (removed: npm run number -- --retire ${slug}; renamed: npm run number -- --rename ${slug} <new-slug>)`);
    }
  }
  return errors;
}

/**
 * Numbers are permanent: compared with an earlier register (the base
 * branch), no number may change, disappear or come back, and `next` may not
 * go down. A slug that is in both keeps its number; a retired number stays
 * retired under its slug. A rename moves a number to a new slug; that's
 * allowed, but the old slug can't be numbered again in the same change.
 */
export function compareRegisters(before, after) {
  const errors = [];
  const where = (register) => {
    const map = new Map();
    for (const group of ["entries", "retired"]) for (const [slug, n] of Object.entries(register[group])) map.set(n, { slug, group });
    return map;
  };
  const now = where(after);
  for (const [n, { slug, group }] of where(before)) {
    const found = now.get(n);
    if (!found) {
      errors.push(`${REGISTER_FILE}: № ${formatEntry(n)} (${slug}) was removed; numbers are permanent (retire it instead: npm run number -- --retire ${slug})`);
    } else if (group === "retired" && found.group !== "retired") {
      errors.push(`${REGISTER_FILE}: № ${formatEntry(n)} was retired and can't be given out again`);
    }
  }
  for (const [slug, n] of Object.entries(before.entries)) {
    const later = after.entries[slug] ?? after.retired[slug];
    if (later !== undefined && later !== n) {
      errors.push(`${REGISTER_FILE}: ${slug} changed from № ${formatEntry(n)} to № ${formatEntry(later)}; numbers never change`);
    }
  }
  for (const [slug, n] of Object.entries(before.retired)) {
    if (after.retired[slug] !== n) {
      errors.push(`${REGISTER_FILE}: ${slug} was retired with № ${formatEntry(n)}; a retired entry stays as it is`);
    }
  }
  if (after.next < before.next) errors.push(`${REGISTER_FILE}: "next" went down from ${before.next} to ${after.next}; numbers are never reused`);
  return errors;
}

/** "1" → "001": at least three digits. */
export function formatEntry(number) {
  return String(number).padStart(3, "0");
}

/** The next number goes to `slug`. Pure: returns a new register. */
export function assignNumber(register, slug) {
  if (Object.hasOwn(register.entries, slug)) throw new Error(`${slug} already has № ${formatEntry(register.entries[slug])}`);
  if (Object.hasOwn(register.retired, slug)) throw new Error(`${slug} was retired with № ${formatEntry(register.retired[slug])}; a removed prototype's number isn't reused. Pick another slug`);
  return { next: register.next + 1, entries: { ...register.entries, [slug]: register.next }, retired: register.retired };
}

/** A removed prototype keeps its number, out of use. */
export function retireNumber(register, slug) {
  if (!Object.hasOwn(register.entries, slug)) throw new Error(`${slug} has no number to retire`);
  const { [slug]: number, ...entries } = register.entries;
  return { next: register.next, entries, retired: { ...register.retired, [slug]: number } };
}

/** A renamed prototype keeps its number. */
export function renameEntry(register, from, to) {
  if (!Object.hasOwn(register.entries, from)) throw new Error(`${from} has no number`);
  if (Object.hasOwn(register.entries, to) || Object.hasOwn(register.retired, to)) throw new Error(`${to} already has a number`);
  const entries = Object.fromEntries(Object.entries(register.entries).map(([slug, n]) => [slug === from ? to : slug, n]));
  return { next: register.next, entries, retired: register.retired };
}

/** One entry per line, in number order, so two branches adding numbers conflict in Git. */
export function serializeRegister(register) {
  const byNumber = (map) => Object.fromEntries(Object.entries(map).sort((a, b) => a[1] - b[1]));
  return JSON.stringify({ next: register.next, entries: byNumber(register.entries), retired: byNumber(register.retired) }, null, 2) + "\n";
}

/** @returns {Register} an invalid register throws, like invalid metadata. */
export function readRegister(root) {
  const { register, errors } = parseRegister(fs.readFileSync(registerPath(root), "utf8"));
  if (!register) throw new Error(errors.join("\n"));
  return register;
}

/**
 * @typedef {{ next: number, entries: Record<string, number>, retired: Record<string, number> }} Register
 */
