// What check:fast compares with: the commit where this branch left its base
// branch. Everything committed since then counts, pushed or not, with
// everything staged, unstaged and untracked. Nothing here guesses: a base
// that can't be resolved, a history that can't be read or an empty answer is
// `full`, and check:fast then runs the whole verification.
import { execFileSync } from "node:child_process";

const list = (text) => text.split("\0").filter(Boolean);

/**
 * @param {string} root the repository
 * @param {string} base the base branch, as named: "origin/main"
 * @returns {{ full: true, why: string } | { full: false, sha: string, head: string, commits: number, committed: string[], uncommitted: string[], files: string[] }}
 */
export function branchChange(root, base) {
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  let sha;
  let head;
  try {
    head = git("rev-parse", "--verify", "HEAD^{commit}").trim();
    const tip = git("rev-parse", "--verify", "--end-of-options", `${base}^{commit}`).trim();
    sha = git("merge-base", tip, head).trim();
  } catch {
    return { full: true, why: `the base "${base}" can't be resolved here (is it fetched, with enough history?)` };
  }
  if (!/^[0-9a-f]{40,64}$/.test(sha)) return { full: true, why: `the base "${base}" did not resolve to one commit` };
  try {
    // --no-renames: a moved file counts at both of its paths. -uall: every untracked file, not its folder.
    const committed = list(git("diff", "--name-only", "-z", "--no-renames", sha, head));
    const uncommitted = list(git("status", "--porcelain", "-z", "--untracked-files=all", "--no-renames")).map((entry) => entry.slice(3));
    const commits = Number(git("rev-list", "--count", `${sha}..${head}`).trim());
    const files = [...new Set([...committed, ...uncommitted])].sort();
    // No changed file is not "nothing to check": nothing says which groups matter.
    if (files.length === 0) return { full: true, why: `no file differs from the base ${sha}, so nothing says which checks would be enough` };
    return { full: false, sha, head, commits, committed, uncommitted, files };
  } catch (error) {
    return { full: true, why: `what changed since ${sha} can't be read (${String(error.message).split("\n")[0]})` };
  }
}
