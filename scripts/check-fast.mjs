#!/usr/bin/env node
// A shorter check for ordinary work on one prototype or one known part of
// Trail. NOT release evidence: it leaves out Stockroom's reliability groups,
// the fixture-build tests and every browser group the change can't reach.
//
//   npm run check:fast                         everything since this branch left origin/main
//   npm run check:fast -- --base <branch>      the same, for another base branch
//   npm run check:fast -- --dry-run            say what it would run, and run nothing
//
// "Everything" is every commit since that point, pushed or not, with what is
// staged, unstaged and untracked (scripts/lib/fast-baseline.mjs). It prints
// the commit it resolved the base to and lists the files. If the base can't
// be resolved, or no file differs, it runs check:full with the same base:
// no changed file is never taken to mean that little needs checking.
//
// The static checks, the unit and tool tests and a production build always
// run. The browser groups come from the changed files
// (scripts/lib/fast-selection.mjs). A changed file it doesn't know, anything
// shared (lib, scripts, ui, styles, access, packages, Stockroom's API), makes
// it run the whole of check:full instead, and say why. CI refuses it.
import { branchChange } from "./lib/fast-baseline.mjs";
import { selectForChange } from "./lib/fast-selection.mjs";
import { ROOT, parseArgs } from "./lib/prototypes.mjs";
import { node, npm, runSteps, stepTable } from "./lib/steps.mjs";

function fail(message) {
  console.error(message);
  process.exit(1);
}
if (process.env.CI) fail("check:fast is refused in CI: CI runs the whole suite (npm run check:full, or the workflow's own steps).");

let base;
let dry;
try {
  const args = parseArgs(process.argv.slice(2), { options: ["base"], flags: ["dry-run"] });
  dry = args.flags.has("dry-run");
  if (args.positional.length > 0) throw new Error(`Unexpected argument ${args.positional[0]}`);
  base = args.options.base?.at(-1) ?? "origin/main";
} catch (error) {
  fail(`${error.message}\nUsage: npm run check:fast -- [--base <branch>] [--dry-run]`);
}

const full = (why, files = []) => {
  console.log(`check:fast: ${why}, so this runs check:full.${files.length > 0 ? `\n${files.map((file) => `  ${file}`).join("\n")}` : ""}`);
  if (dry) {
    console.log(`Dry run. Would run: node scripts/check-full.mjs --base ${base}`);
    process.exit(0);
  }
  // The same base goes with it: check:full's metadata step compares with it, and fails if it can't be found.
  const { results, failed } = runSteps([{ label: `check:full, compared with ${base}`, ...node("check-full.mjs", "--base", base) }], { root: ROOT });
  console.log(failed ? "\ncheck:fast → check:full FAILED." : `\ncheck:fast → check:full passed (${Math.round(results[0].ms / 1000)} s). This was the whole verification, not a partial run.`);
  process.exit(failed ? 1 : 0);
};

const change = branchChange(ROOT, base);
if (change.full) full(change.why);
const { files } = change;
console.log(`check:fast: compared with ${base}, where this branch left it: ${change.sha}`);
console.log(`  ${change.commits} ${change.commits === 1 ? "commit" : "commits"} since then (${change.committed.length} ${change.committed.length === 1 ? "file" : "files"}), and ${change.uncommitted.length} staged, unstaged or untracked. ${files.length} changed ${files.length === 1 ? "file" : "files"} in all:`);
for (const file of files.slice(0, 40)) console.log(`  ${file}`);
if (files.length > 40) console.log(`  … and ${files.length - 40} more`);
const choice = selectForChange(files);
if (choice.full) full("these files are shared or unknown", choice.because);

console.log(`Browser groups: ${choice.groups.join(", ")}.`);
if (dry) {
  console.log(`Dry run. Would run the static checks, the unit and tool tests, a build, and: node scripts/check-ui.mjs --no-build --only ${choice.groups.join(",")}`);
  process.exit(0);
}
const steps = [
  { label: "public routes", ...node("generate-public-routes.mjs") },
  { label: "metadata check", ...node("check-metadata.mjs", ...(base ? ["--base", base] : [])) },
  { label: "route check", ...node("generate-public-routes.mjs", "--check") },
  { label: "access check", ...node("check-access.mjs") },
  { label: "lint", ...npm("lint") },
  { label: "types", ...npm("typecheck") },
  { label: "prototype unit tests", ...node("unit-tests.mjs") },
  { label: "tool tests", ...npm("test:tools") },
  { label: "production build", ...npm("build") },
  { label: `browser checks: ${choice.groups.join(", ")}`, ...node("check-ui.mjs", "--no-build", "--only", choice.groups.join(",")) },
];
const { results, failed } = runSteps(steps, { root: ROOT });
console.log(`\n${stepTable(results).join("\n")}`);
console.log("\nNot run by check:fast: Stockroom's reliability groups, the LAN checks, the other browser groups,\nthe metadata-check tests, and the route and access tests that build fixtures. See the browser step's own list.");
console.log(failed ? `\ncheck:fast FAILED at "${failed}".` : "\ncheck:fast passed. PARTIAL: this is not release evidence. Run npm run check:full before a release or a shared change.");
process.exit(failed ? 1 : 0);
