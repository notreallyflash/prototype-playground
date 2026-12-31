// The browser checks' own rules: what a command line selects, what a run may
// claim, and what happens when a group breaks. No browser is started.
//
//   npm run test:tools
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { GROUPS, RELIABILITY, parseCheckArgs, planRun, runGroups, summarize } from "./lib/check-groups.mjs";
import { ALWAYS, selectForChange } from "./lib/fast-selection.mjs";
import { runSteps, stepTable } from "./lib/steps.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const PARTS = ["lostAnswerChecks", "signOutChecks", "focusChecks"];
const SLUGS = ["meeting-room", "motion-tuner", "nightwire", "nightwire-tuner", "stockroom"];
const names = (list) => list.map((entry) => entry.name);
const whole = planRun(parseCheckArgs([], PARTS), SLUGS, PARTS);

test("with no arguments, everything runs, in the suite's order, and the run is whole", () => {
  const args = parseCheckArgs([], PARTS);
  assert.deepEqual(args, { noBuild: false, port: 3110, skipReliability: false, only: null, parts: null });
  assert.equal(whole.partial, false);
  assert.deepEqual(whole.skipped, []);
  assert.deepEqual(whole.absent, []);
  const expected = GROUPS.flatMap((group) => (group.name === RELIABILITY ? PARTS.map((part) => `${RELIABILITY} / ${part}`) : [group.name]));
  assert.deepEqual(names(whole.run), expected);
  // The long group and the LAN checks are in a default run: release evidence needs both.
  assert.ok(expected.includes("lan") && expected.some((name) => name.startsWith(RELIABILITY)));
});

test("--no-build and --port are read as before", () => {
  assert.equal(parseCheckArgs(["--no-build"], PARTS).noBuild, true);
  assert.equal(parseCheckArgs(["--port", "4000"], PARTS).port, 4000);
  assert.equal(parseCheckArgs(["--port=4001"], PARTS).port, 4001);
  assert.throws(() => parseCheckArgs(["--port", "0"], PARTS), /whole number/);
  assert.throws(() => parseCheckArgs(["--port"], PARTS), /needs a value/);
  assert.throws(() => parseCheckArgs(["stockroom"], PARTS), /Unexpected argument/);
  assert.throws(() => parseCheckArgs(["--fast"], PARTS), /Unknown option/);
});

test("--only takes groups, with commas or repeated, and keeps the suite's order", () => {
  assert.deepEqual(parseCheckArgs(["--only", "stockroom,platform"], PARTS).only, ["platform", "stockroom"]);
  assert.deepEqual(parseCheckArgs(["--only", "review", "--only=atrium"], PARTS).only, ["review", "atrium"]);
  const plan = planRun(parseCheckArgs(["--only", "review, sign-in"], PARTS), SLUGS, PARTS);
  assert.deepEqual(names(plan.run), ["sign-in", "review"]);
  assert.equal(plan.partial, true);
  assert.equal(plan.run.length + plan.skipped.length, whole.run.length);
});

test("an unknown group is refused, with the groups there are", () => {
  assert.throws(() => parseCheckArgs(["--only", "stockrom"], PARTS), /Unknown group "stockrom"\. The groups are: platform, .*stockroom-reliability, lan/);
  assert.throws(() => parseCheckArgs(["--only", "review,,atrium"], PARTS), /group names/);
  assert.throws(() => parseCheckArgs(["--only"], PARTS), /needs a value/);
  assert.throws(() => parseCheckArgs(["--only", "reliability:nope"], PARTS), /Unknown part of stockroom-reliability: "nope"\. It has: lostAnswerChecks/);
});

test("reliability is in by default, out with --skip-reliability, and can be run by part", () => {
  const skip = planRun(parseCheckArgs(["--skip-reliability"], PARTS), SLUGS, PARTS);
  assert.equal(skip.partial, true);
  assert.deepEqual(skip.skipped, PARTS.map((part) => ({ name: `${RELIABILITY} / ${part}`, reason: "--skip-reliability" })));
  assert.equal(skip.run.length + skip.skipped.length, whole.run.length, "run and skipped always add up to the whole suite");
  assert.ok(names(skip.run).includes("stockroom"), "Stockroom's basic checks stay");
  assert.ok(names(skip.run).includes("lan"));
  assert.ok(!names(skip.run).some((name) => name.startsWith(RELIABILITY)));

  const part = planRun(parseCheckArgs(["--only", "reliability:signOutChecks"], PARTS), SLUGS, PARTS);
  assert.deepEqual(names(part.run), [`${RELIABILITY} / signOutChecks`]);
  assert.ok(names(part.skipped).includes(`${RELIABILITY} / focusChecks`));

  const all = planRun(parseCheckArgs(["--only", `reliability:signOutChecks,${RELIABILITY}`], PARTS), SLUGS, PARTS);
  assert.equal(all.run.length, PARTS.length, "the whole group, named, wins over one part");
  assert.throws(() => parseCheckArgs(["--skip-reliability", "--only", RELIABILITY], PARTS), /contradict/);
  assert.throws(() => parseCheckArgs(["--skip-reliability", "--only", "reliability:focusChecks"], PARTS), /contradict/);
});

test("a group whose prototype isn't in the build is absent, which is not partial", () => {
  const plan = planRun(parseCheckArgs([], PARTS), ["motion-tuner"], PARTS);
  assert.equal(plan.partial, false);
  assert.deepEqual(names(plan.run), ["platform", "sign-in", "identity", "gallery-links", "review", "motion-tuner", "motion-tuner-workbench"]);
  assert.ok(names(plan.absent).includes("stockroom") && names(plan.absent).includes("lan"));
});

/** Runs a plan with made-up groups: `behaviour[name]` is how many checks fail, or an Error to throw. */
async function fake(plan, behaviour = {}, { healthy = async () => true, cleanup } = {}) {
  let counted = { checks: 0, failed: 0 };
  let clock = 0;
  const ran = [];
  const outcome = await runGroups(plan.run, {
    begin: () => (counted = { checks: 0, failed: 0 }),
    tally: () => counted,
    now: () => clock,
    healthy,
    cleanup,
    execute: async (entry) => {
      ran.push(entry.name);
      clock += 1500;
      const what = behaviour[entry.name] ?? 0;
      counted = { checks: 3, failed: what instanceof Error ? 0 : what };
      if (what instanceof Error) throw what;
    },
  });
  return { ...outcome, ran, summary: summarize({ ...outcome, plan, version: "1.0", at: "2027-01-01T00:00:00.000Z", totalMs: clock }) };
}
const last = (summary, n = 2) => summary.lines.at(-n);

test("a whole run that passes ends with the line that has always meant so", async () => {
  const { summary, results } = await fake(whole);
  assert.equal(summary.ok, true);
  assert.equal(last(summary), `check:ui passed: ${results.length * 3}/${results.length * 3} checks, Chromium 1.0, 2027-01-01T00:00:00.000Z`);
  assert.match(last(summary, 1), /^Whole suite, \d+ groups, /);
  assert.ok(results.every((r) => r.status === "passed" && r.ms === 1500));
  assert.ok(summary.lines.some((line) => /PASSED\s+stockroom\s+3\/3\s+1\.5 s/.test(line)), "each group has its count and its time");
});

test("a partial run never ends with the whole run's line, passing or failing", async () => {
  const plan = planRun(parseCheckArgs(["--skip-reliability"], PARTS), SLUGS, PARTS);
  for (const behaviour of [{}, { stockroom: 1 }]) {
    const { summary } = await fake(plan, behaviour);
    const text = summary.lines.join("\n");
    assert.doesNotMatch(text, /^check:ui (passed|FAILED):/m);
    assert.match(last(summary), /^check:ui PARTIAL (passed|FAILED): \d+\/\d+ checks in 13 of 16 groups, /);
    assert.match(last(summary, 1), /not release evidence/);
    assert.match(text, /Skipped, 3 groups:\n {2}stockroom-reliability \/ lostAnswerChecks \(--skip-reliability\)/);
  }
  assert.equal((await fake(plan, { stockroom: 1 })).summary.ok, false);
});

test("failed checks fail the run, and are counted against their group", async () => {
  const { summary, results, ran } = await fake(whole, { identity: 2 });
  assert.equal(summary.ok, false);
  assert.equal(summary.failed, 2);
  assert.equal(results.find((r) => r.name === "identity").status, "failed");
  assert.equal(ran.length, whole.run.length, "the groups after it still run");
  assert.match(last(summary), /^check:ui FAILED: \d+\/\d+ checks, /);
});

test("a group that throws is reported once, cleaned up after, and the rest run", async () => {
  const cleaned = [];
  const { summary, results, ran, stopped } = await fake(whole, { review: new Error("locator.click: Timeout 30000ms exceeded.\n  at somewhere") }, { cleanup: async (entry) => void cleaned.push(entry.name) });
  assert.equal(stopped, null);
  assert.equal(ran.length, whole.run.length);
  assert.deepEqual(cleaned, ["review"]);
  assert.equal(results.find((r) => r.name === "review").status, "stopped");
  assert.equal(results.filter((r) => r.status === "passed").length, whole.run.length - 1);
  assert.equal(summary.ok, false, "an error is never a pass, even with no failed check");
  assert.ok(summary.lines.some((line) => line.includes("stopped by an error, not by a check: locator.click: Timeout 30000ms exceeded.")));
  assert.ok(!summary.lines.some((line) => line.includes("at somewhere")), "one line of the error, not its stack");
});

test("when the server or browser is gone, the run stops and the rest are not run, not failed", async () => {
  for (const healthy of [async () => false, async () => Promise.reject(new Error("ECONNREFUSED"))]) {
    const { summary, results, ran, stopped } = await fake(whole, { identity: new Error("Target closed") }, { healthy });
    assert.equal(stopped, "identity");
    assert.deepEqual(ran, ["platform", "sign-in", "identity"]);
    assert.equal(results.filter((r) => r.status === "not run").length, whole.run.length - 3);
    assert.equal(summary.failed, 0, "no check of a later group is counted as failed");
    assert.equal(summary.ok, false);
    assert.match(summary.lines.join("\n"), /stopped answering after "identity"\. The \d+ groups after it did not run; they are not failures of their own\./);
  }
});

test("a cleanup that fails stops the run too: the shared state can't be trusted", async () => {
  const { stopped, ran } = await fake(whole, { stockroom: new Error("x") }, { cleanup: async () => Promise.reject(new Error("reset refused")) });
  assert.equal(stopped, "stockroom");
  assert.equal(ran.at(-1), "stockroom");
});

test("check:fast picks groups only for changes it knows, and always keeps Stockroom's basic checks", () => {
  assert.deepEqual(selectForChange([]), { full: false, groups: ALWAYS });
  assert.ok(ALWAYS.includes("stockroom") && !ALWAYS.includes(RELIABILITY));
  assert.deepEqual(selectForChange(["docs/DECISIONS.md", "README.md", "app/prototypes/nightwire/HOW_IT_WORKS.md"]), { full: false, groups: ALWAYS });
  assert.deepEqual(selectForChange(["app/prototypes/meeting-room/booking.ts"]).groups, [...ALWAYS, "atrium"]);
  assert.deepEqual(selectForChange(["components/review/plans.ts", "app/review/[slug]/page.tsx"]).groups, [...ALWAYS, "review"]);
  assert.ok(selectForChange(["components/nightwire/theme.module.css"]).groups.includes("nightwire-tuner"));
  const known = new Set(GROUPS.map((group) => group.name));
  for (const file of ["app/prototypes/motion-tuner/x.ts", "app/prototypes/nightwire-tuner/x.ts", "app/prototypes/stockroom/x.ts", "components/gallery/gallery.tsx"]) {
    for (const group of selectForChange([file]).groups) assert.ok(known.has(group), `${group} is a real group`);
  }
});

test("check:fast sends anything shared or unknown to the whole suite", () => {
  for (const file of ["lib/region.mjs", "scripts/check-ui.mjs", "components/ui/button.tsx", "app/globals.css", "proxy.ts", "package.json", "package-lock.json", "app/api/stockroom/reset/route.ts", "components/site-header.tsx", ".github/workflows/ci.yml", "app/prototypes/brand-new/prototype.tsx", "something/new.ts"]) {
    assert.deepEqual(selectForChange(["docs/x.md", file]), { full: true, because: [file] }, file);
  }
});

test("steps are timed, stop at the first failure, and the table says what didn't run", () => {
  let clock = 0;
  const lines = [];
  const steps = ["lint", "types", "build"].map((label) => ({ label, command: label, args: [], shell: false }));
  const run = (command) => ((clock += 2000), { status: command === "types" ? 1 : 0 });
  const { results, failed } = runSteps(steps, { root: ".", run, now: () => clock, log: (line) => lines.push(line) });
  assert.equal(failed, "types");
  assert.deepEqual(results.map((r) => [r.label, r.status, r.ms]), [["lint", "passed", 2000], ["types", "failed", 2000], ["build", "not run", 0]]);
  assert.ok(lines.includes("  ✓ lint: 2.0 s") && lines.includes("  ✗ types: 2.0 s"));
  const table = stepTable(results).join("\n");
  assert.match(table, /PASSED\s+lint\s+2\.0 s\n\s+FAILED\s+types\s+2\.0 s\n\s+NOT RUN\s+build\n\s+total\s+4\.0 s/);
});

test("in CI, a partial browser run and check:fast are refused before anything starts", () => {
  const env = { ...process.env, CI: "true" };
  for (const args of [["scripts/check-ui.mjs", "--no-build", "--skip-reliability"], ["scripts/check-ui.mjs", "--no-build", "--only", "review"], ["scripts/check-fast.mjs"]]) {
    const run = spawnSync(process.execPath, args, { cwd: ROOT, env, encoding: "utf8" });
    assert.equal(run.status, 1, args.join(" "));
    assert.match(run.stderr, /CI .*whole suite/s, args.join(" "));
  }
});

test("the command line's mistakes are reported with the usage, before a build or a server", () => {
  const run = spawnSync(process.execPath, ["scripts/check-ui.mjs", "--only", "everything"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Unknown group "everything"/);
  assert.match(run.stderr, /Usage: npm run check:ui/);
});
