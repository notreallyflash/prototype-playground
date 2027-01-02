#!/usr/bin/env node
// Everything, for a release, a shared change or anything risky: the commands
// CI's workflow runs, in its order (scripts/lib/steps.mjs, fullSteps). The
// browser checks are the whole suite, with Stockroom's reliability groups and
// the LAN checks. Nothing can be left out from here.
//
//   npm run check:full                       compared with origin/main
//   npm run check:full -- --base <branch>    compared with another base branch
//
// The base is for one step: metadata compared with where this branch left the
// base branch, as CI does with HEAD^1 of its merge checkout. A base that
// can't be found fails that step; it is never skipped.
//
// It matches CI's commands, not CI's machine: CI runs on ubuntu-24.04 with
// Node 22, and runs the unit tests again on Node 20.11.0, the minimum. Here
// everything runs once, on this system and the Node installed, and the end
// of the run says which those were.
//
// It stops at the first step that fails. The last lines say how long each
// step took; the browser step prints its own table of groups before that.
import { ROOT, parseArgs } from "./lib/prototypes.mjs";
import { fullSteps, runSteps, stepTable } from "./lib/steps.mjs";

let base;
try {
  const args = parseArgs(process.argv.slice(2), { options: ["base"] });
  if (args.positional.length > 0) throw new Error(`Unexpected argument ${args.positional[0]}`);
  // CI checks out the pull request merged into its base, so the base is the first parent.
  base = args.options.base?.at(-1) ?? (process.env.CI ? "HEAD^1" : "origin/main");
} catch (error) {
  console.error(`${error.message}\nUsage: npm run check:full -- [--base <branch>]`);
  process.exit(1);
}

const { results, failed } = runSteps(fullSteps(base), { root: ROOT });
console.log(`\n${stepTable(results).join("\n")}`);
console.log(`\nThese are CI's commands, run on ${process.platform} with Node ${process.version}. CI runs them on ubuntu-24.04 with Node 22, and the unit tests again on Node 20.11.0.`);
console.log("This run does not reproduce CI's operating system or its Node 20.11.0 run, and is not a CI result.");
console.log(failed ? `\ncheck:full FAILED at "${failed}".` : "\ncheck:full passed: every step, with the whole browser suite.");
process.exit(failed ? 1 : 0);
