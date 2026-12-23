#!/usr/bin/env node
// One command to finish a prototype, new or edited. It does the steps
// CLAUDE.md lists, in order, and stops at the first one that fails:
//
//   1. the prototype's files and HOW_IT_WORKS.md sections are there
//   2. a new prototype gets its permanent entry number
//   3. updatedAt is bumped if its files changed
//   4. the public routes are regenerated
//   5. metadata, route and access checks, lint, types, unit tests, build
//   6. both thumbnails are captured
//   7. the browser checks run
//
//   npm run finish -- <slug>                   everything
//   npm run finish -- <slug> --check           steps 1–3 as a dry run: reports, changes nothing
//   npm run finish -- <slug> --no-thumbnails   nothing visual changed: keep the images as they are
//   npm run finish -- <slug> --base origin/main   compare with a branch, not the last commit
//
// Safe to run again: a number is given once, and updatedAt is bumped once.
// It only ever writes the named prototype's metadata.json, its line in
// lib/entry-numbers.json, its two thumbnails and the generated app/p routes.
// It never commits; git is the owner's.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { prepare } from "./lib/finish.mjs";
import { ROOT, parseArgs, thumbnailPaths } from "./lib/prototypes.mjs";

const USAGE = "Usage: npm run finish -- <slug> [--check] [--no-thumbnails] [--base <branch>]";
const list = (mark, lines) => lines.map((line) => `  ${mark} ${line}`).join("\n");
const relative = (file) => path.relative(ROOT, file).replaceAll("\\", "/");

function fail(message) {
  console.error(message);
  process.exit(1);
}

let args;
try {
  args = parseArgs(process.argv.slice(2), { flags: ["check", "no-thumbnails"], options: ["base"] });
} catch (error) {
  fail(`${error.message}\n${USAGE}`);
}
if (args.positional.length !== 1) fail(USAGE);
const [slug] = args.positional;
const base = args.options.base?.at(-1);
const dryRun = args.flags.has("check");
const capture = !args.flags.has("no-thumbnails");

console.log(`▸ ${slug}: files, entry number, updatedAt${dryRun ? " (dry run)" : ""}`);
const { problems, changes, notes } = prepare({ root: ROOT, slug, base, write: !dryRun });
if (notes.length > 0) console.log(list("·", notes));
if (problems.length > 0) {
  if (changes.length > 0) console.log(list("·", changes.map((change) => `not done yet: ${change}`)));
  fail(`${list("✗", problems)}\nNothing was changed. Fix ${problems.length === 1 ? "this" : "these"} and run the command again.`);
}
if (changes.length > 0) console.log(list(dryRun ? "would:" : "✓", changes));

const thumbnails = Object.values(thumbnailPaths(slug));
const missingThumbnails = thumbnails.filter((file) => !fs.existsSync(file)).map(relative);
if (dryRun) {
  if (missingThumbnails.length > 0) console.log(list("would:", [`capture ${missingThumbnails.join(" and ")}`]));
  console.log(`✓ Nothing was changed. Run without --check to finish ${slug}.`);
  process.exit(0);
}
if (!capture && missingThumbnails.length > 0) {
  fail(`  ✗ ${missingThumbnails.join(" and ")} missing: run without --no-thumbnails.`);
}

const node = (script, ...rest) => [process.execPath, [path.join("scripts", script), ...rest], false];
// npm scripts go through the shell (npm is a .cmd file on Windows); nothing typed by the caller is in them.
const npm = (name) => [`npm run --silent ${name}`, [], true];
const steps = [
  ["public routes", node("generate-public-routes.mjs")],
  ["metadata check", node("check-metadata.mjs", ...(base ? ["--base", base] : []))],
  ["route check", node("generate-public-routes.mjs", "--check")],
  ["access check", node("check-access.mjs")],
  ["lint", npm("lint")],
  ["types", npm("typecheck")],
  ["unit tests", node("unit-tests.mjs")],
  ["production build", npm("build")],
  ...(capture ? [["thumbnails", node("capture-thumbnails.mjs", slug, "--no-build")]] : []),
  ["browser checks", node("check-ui.mjs", "--no-build")],
];
for (const [index, [label, [command, commandArgs, shell]]] of steps.entries()) {
  console.log(`\n▸ ${index + 1}/${steps.length} ${label}`);
  const run = spawnSync(command, commandArgs, { cwd: ROOT, stdio: "inherit", shell });
  if (run.status !== 0) {
    fail(`\n✗ Stopped at "${label}". Fix it and run the same command again: finished steps are safe to repeat.`);
  }
}

console.log(`\n✓ ${slug} is finished.`);
if (capture) console.log(`  Look at both images before reporting: ${thumbnails.map(relative).join(", ")}`);
console.log(`  Documentation in the app: /how-it-works/${slug}`);
console.log("  Nothing was committed. Report what changed; the owner handles git.");
