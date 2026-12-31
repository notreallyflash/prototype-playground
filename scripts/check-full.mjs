#!/usr/bin/env node
// Everything, for a release, a shared change or anything risky: what CI runs,
// in CI's order. The browser checks are the whole suite, with Stockroom's
// reliability groups and the LAN checks. Nothing can be left out from here.
//
//   npm run check:full
//
// It stops at the first step that fails. The last lines say how long each
// step took; the browser step prints its own table of groups before that.
import { ROOT } from "./lib/prototypes.mjs";
import { node, npm, runSteps, stepTable } from "./lib/steps.mjs";

if (process.argv.length > 2) {
  console.error("check:full takes no arguments: it always runs everything.");
  process.exit(1);
}

const FULL_STEPS = [
  { label: "prototype unit tests", ...node("unit-tests.mjs") },
  { label: "metadata check tests", ...npm("test:metadata") },
  { label: "tool tests", ...npm("test:tools") },
  { label: "metadata, routes, access, lint, types, build", ...npm("verify") },
  { label: "public route tests (builds fixtures)", ...npm("test:routes") },
  { label: "access gate tests (builds fixtures)", ...npm("test:access") },
  { label: "browser checks, whole suite", ...node("check-ui.mjs", "--no-build") },
];

const { results, failed } = runSteps(FULL_STEPS, { root: ROOT });
console.log(`\n${stepTable(results).join("\n")}`);
console.log(failed ? `\ncheck:full FAILED at "${failed}".` : "\ncheck:full passed: every step, with the whole browser suite.");
process.exit(failed ? 1 : 0);
