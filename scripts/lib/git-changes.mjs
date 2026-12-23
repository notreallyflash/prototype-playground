// What changed in app/prototypes since a commit. Shared by check-metadata
// (which reports) and finish (which fixes what it safely can).
import { execFileSync } from "node:child_process";

export function git(root, ...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

/**
 * The commit to compare with, or null without git history. With a base, that
 * is where this branch left it, so newer work on the base branch isn't blamed
 * on this one. A base that can't be resolved is an error: skipping would let
 * CI pass unchecked.
 */
export function comparisonCommit(root, base) {
  if (base === undefined) {
    try {
      return git(root, "rev-parse", "--verify", "HEAD").trim();
    } catch {
      return null;
    }
  }
  try {
    const commit = git(root, "rev-parse", "--verify", "--end-of-options", `${base}^{commit}`).trim();
    return git(root, "merge-base", commit, "HEAD").trim();
  } catch {
    throw new Error(`Can't compare with base "${base}". Is it fetched, with enough history?`);
  }
}

/** -z keeps unusual file names unquoted; --no-renames also lists the old path. */
export function changedPrototypeSlugs(root, commit) {
  const files = [
    ...git(root, "diff", "--name-only", "--no-renames", "-z", commit, "--", "app/prototypes").split("\0"),
    ...git(root, "ls-files", "--others", "--exclude-standard", "-z", "--", "app/prototypes").split("\0"),
  ];
  const changed = new Set();
  for (const file of files) {
    const match = /^app\/prototypes\/([^/]+)\//.exec(file);
    if (match) changed.add(match[1]);
  }
  return changed;
}

/** A prototype's updatedAt in that commit, or null if it wasn't there (a new prototype). */
export function updatedAtIn(root, commit, slug) {
  try {
    return JSON.parse(git(root, "show", `${commit}:app/prototypes/${slug}/metadata.json`)).updatedAt ?? null;
  } catch {
    return null;
  }
}
