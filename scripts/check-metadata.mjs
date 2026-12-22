#!/usr/bin/env node
// 1. Every folder in app/prototypes is a valid prototype whose metadata.json
//    has exactly the brief's fields (same rules the app build uses).
// 2. Any prototype whose files changed has a newer updatedAt than before.
// 3. Every prototype has a permanent entry number in lib/entry-numbers.json,
//    and, compared with the same commit, no number changed, disappeared or
//    was reused (D-19).
//
//   npm run check:metadata                        changes since the last commit
//   npm run check:metadata -- --base origin/main  everything on this branch, committed or not
//
// CI uses --base: its checkout has no uncommitted changes, so comparing with
// HEAD would always pass.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import {
  REGISTER_FILE,
  checkAgainstPrototypes,
  compareRegisters,
  parseRegister,
  registerPath,
} from "../lib/entry-numbers.mjs";
import { ROOT, discover, parseArgs } from "./lib/prototypes.mjs";

function git(...args) {
  return execFileSync("git", args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
}

/**
 * The commit to compare with. With a base, that is where this branch left it,
 * so newer work on the base branch isn't blamed on this one. A base that
 * can't be resolved is an error: skipping would let CI pass unchecked.
 */
function comparisonCommit(base) {
  if (base === undefined) {
    try {
      return git("rev-parse", "--verify", "HEAD").trim();
    } catch {
      console.warn("! git history unavailable, skipping the updatedAt bump check");
      return null;
    }
  }
  try {
    const commit = git("rev-parse", "--verify", "--end-of-options", `${base}^{commit}`).trim();
    return git("merge-base", commit, "HEAD").trim();
  } catch {
    throw new Error(`Can't compare with base "${base}". Is it fetched, with enough history?`);
  }
}

/** -z keeps unusual file names unquoted; --no-renames also lists the old path. */
function changedPrototypeSlugs(commit) {
  const files = [
    ...git("diff", "--name-only", "--no-renames", "-z", commit, "--", "app/prototypes").split("\0"),
    ...git("ls-files", "--others", "--exclude-standard", "-z", "--", "app/prototypes").split("\0"),
  ];
  const changed = new Set();
  for (const file of files) {
    const match = /^app\/prototypes\/([^/]+)\//.exec(file);
    if (match) changed.add(match[1]);
  }
  return changed;
}

function updatedAtIn(commit, slug) {
  try {
    return JSON.parse(git("show", `${commit}:app/prototypes/${slug}/metadata.json`)).updatedAt ?? null;
  } catch {
    return null; // new prototype, not in that commit
  }
}

function bumpProblems(prototypes, commit) {
  const changed = changedPrototypeSlugs(commit);
  return prototypes
    .filter(({ slug, metadata }) => {
      if (!changed.has(slug)) return false;
      const before = updatedAtIn(commit, slug);
      return before !== null && !(Date.parse(metadata.updatedAt) > Date.parse(before));
    })
    .map(
      ({ slug }) =>
        `app/prototypes/${slug}: files changed but updatedAt was not bumped (run: npm run touch -- ${slug})`,
    );
}

function registerProblems(prototypes, commit) {
  let text;
  try {
    text = fs.readFileSync(registerPath(ROOT), "utf8");
  } catch {
    return [`${REGISTER_FILE} is missing`];
  }
  const { register, errors } = parseRegister(text);
  if (!register) return errors;
  const problems = checkAgainstPrototypes(register, prototypes.map((p) => p.slug));
  if (commit) {
    let before = null;
    try {
      before = git("show", `${commit}:${REGISTER_FILE.replaceAll("\\", "/")}`);
    } catch {
      // Not in that commit yet: nothing to compare with.
    }
    if (before !== null) {
      const old = parseRegister(before).register;
      if (old) problems.push(...compareRegisters(old, register));
    }
  }
  return problems;
}

function main() {
  const args = parseArgs(process.argv.slice(2), { options: ["base"] });
  if (args.positional.length > 0) throw new Error(`Unexpected argument ${args.positional[0]}`);

  const { prototypes, errors } = discover();
  const commit = comparisonCommit(args.options.base?.at(-1));
  const problems = [
    ...errors,
    ...(commit ? bumpProblems(prototypes, commit) : []),
    ...registerProblems(prototypes, commit),
  ];

  if (problems.length > 0) {
    throw new Error("Metadata check failed:\n" + problems.map((p) => `  ✗ ${p}`).join("\n"));
  }
  const n = prototypes.length;
  console.log(`✓ metadata OK (${n} prototype${n === 1 ? "" : "s"})`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
