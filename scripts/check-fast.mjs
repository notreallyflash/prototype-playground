#!/usr/bin/env node
// A shorter check for ordinary work on one prototype or one known part of
// Trail. NOT release evidence: it leaves out Stockroom's reliability groups,
// the fixture-build tests and every browser group the change can't reach.
//
//   npm run check:fast                       what changed since the last commit
//   npm run check:fast -- --base origin/main   everything this branch changed
//
// The static checks, the unit and tool tests and a production build always
// run. The browser groups come from the changed files
// (scripts/lib/fast-selection.mjs). A changed file it doesn't know, anything
// shared (lib, scripts, ui, styles, access, packages, Stockroom's API), makes
// it run the whole of check:full instead, and say why. CI refuses it.
import { execFileSync } from "node:child_process";
import { selectForChange } from "./lib/fast-selection.mjs";
import { ROOT, parseArgs } from "./lib/prototypes.mjs";
import { node, npm, runSteps, stepTable } from "./lib/steps.mjs";

function fail(message) {
  console.error(message);
  process.exit(1);
}
if (process.env.CI) fail("check:fast is refused in CI: CI runs the whole suite (npm run check:full, or the workflow's own steps).");

let base;
try {
  const args = parseArgs(process.argv.slice(2), { options: ["base"] });
  if (args.positional.length > 0) throw new Error(`Unexpected argument ${args.positional[0]}`);
  base = args.options.base?.at(-1);
} catch (error) {
  fail(`${error.message}\nUsage: npm run check:fast -- [--base <branch>]`);
}

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
let files;
try {
  // Uncommitted and untracked files, plus everything since the base when one is given.
  const dirty = git("status", "--porcelain", "-z", "--untracked-files=all").split("\0").filter(Boolean).flatMap((entry) => [entry.slice(3)]);
  const since = base ? git("diff", "--name-only", "-z", `${git("merge-base", base, "HEAD").trim()}`, "HEAD").split("\0").filter(Boolean) : [];
  files = [...new Set([...dirty, ...since])].sort();
} catch (error) {
  fail(`Can't tell what changed (${String(error.message).split("\n")[0]}). Run npm run check:full.`);
}

const choice = selectForChange(files);
console.log(`check:fast: ${files.length} changed ${files.length === 1 ? "file" : "files"}${base ? ` since ${base}` : " since the last commit"}.`);
if (choice.full) {
  console.log(`These need the whole suite, so this runs check:full:\n${choice.because.map((file) => `  ${file}`).join("\n")}`);
  const { results, failed } = runSteps([{ label: "check:full", ...node("check-full.mjs") }], { root: ROOT });
  console.log(failed ? "\ncheck:fast → check:full FAILED." : `\ncheck:fast → check:full passed (${Math.round(results[0].ms / 1000)} s). This was the whole suite.`);
  process.exit(failed ? 1 : 0);
}

console.log(`Browser groups: ${choice.groups.join(", ")}.`);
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
