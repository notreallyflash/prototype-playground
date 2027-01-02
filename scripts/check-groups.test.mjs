// The browser checks' own rules: what a command line selects, what a run may
// claim, and what happens when a group breaks. No browser is started.
//
//   npm run test:tools
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { GROUPS, RELIABILITY, parseCheckArgs, planRun, runGroups, summarize } from "./lib/check-groups.mjs";
import { branchChange } from "./lib/fast-baseline.mjs";
import { ALWAYS, selectForChange } from "./lib/fast-selection.mjs";
import { runSteps, stepTable } from "./lib/steps.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const PARTS = ["lostAnswerChecks", "signOutChecks", "focusChecks"];
const SLUGS = ["meeting-room", "motion-tuner", "nightwire", "nightwire-tuner", "prism", "stockroom"];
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
  assert.deepEqual(names(plan.run), ["platform", "sign-in", "identity", "gallery-links", "review", "records", "motion-tuner", "motion-tuner-workbench"]);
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
    assert.match(last(summary), /^check:ui PARTIAL (passed|FAILED): \d+\/\d+ checks in 15 of 18 groups, /);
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
  // A new prototype brings its review plan and its record with it.
  assert.deepEqual(selectForChange(["app/prototypes/prism/board.tsx"]).groups.sort(), [...ALWAYS, "prism", "review", "records"].sort());
  assert.deepEqual(selectForChange(["components/review/plans.ts", "app/review/[slug]/page.tsx"]).groups, [...ALWAYS, "review", "records"]);
  assert.deepEqual(selectForChange(["app/prototypes/nightwire/RECORD.md"]).groups, [...ALWAYS, "records"]);
  assert.ok(selectForChange(["components/lifecycle/stage-mark.tsx", "app/record/[slug]/page.tsx"]).groups.includes("records"));
  assert.equal(selectForChange(["lib/lifecycle.mjs"]).full, true, "the lifecycle is shared code: the whole suite");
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

// check:full and CI.
test("check:full runs CI's commands, in CI's order, and says which of CI's it can't", async () => {
  const { fullSteps, CI_ONLY } = await import("./lib/steps.mjs");
  const yml = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
  const ci = [...yml.matchAll(/^\s+run: (.+)$/gm)].map((match) => match[1].trim()).filter((run) => run !== "npm ci");
  const steps = fullSteps("origin/main");
  assert.deepEqual([...steps.map((step) => step.ci), ...CI_ONLY].sort(), [...ci].sort(), "every command in ci.yml is a step of check:full, or named as CI's alone");
  const order = steps.map((step) => ci.indexOf(step.ci));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), "in the workflow's order");
  const metadata = steps.find((step) => step.ci.includes("--base"));
  assert.deepEqual(metadata.args.slice(-2), ["--base", "origin/main"], "the metadata step compares with the base branch, not with HEAD");
  assert.ok(steps.at(-1).args.includes("--no-build") && !steps.at(-1).args.some((arg) => arg === "--only" || arg === "--skip-reliability"), "the browser step is the whole suite");
});

test("check:full refuses arguments it doesn't know, before running anything", () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL("./check-full.mjs", import.meta.url)), "--only", "review"], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Usage: npm run check:full/);
});

// What check:fast compares with: real repositories, thrown away afterwards.
function repo() {
  const dir = mkdtempSync(path.join(tmpdir(), "trail-fast-"));
  const git = (...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...args], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  const write = (file, text = file) => {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  };
  const commit = (message, ...files) => {
    for (const file of files) write(file, message + file);
    git("add", "-A");
    git("commit", "-q", "-m", message);
    return git("rev-parse", "HEAD");
  };
  git("init", "-q", "-b", "main");
  const start = commit("start", "README.md", "app/prototypes/motion-tuner/prototype.tsx");
  git("checkout", "-q", "-b", "feature");
  return { dir, git, write, commit, start, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("check:fast on a clean branch of several commits compares with where it left the base, not with the last commit", () => {
  const r = repo();
  try {
    r.commit("one", "app/prototypes/motion-tuner/prototype.tsx");
    r.commit("two", "components/review/plans.ts");
    r.commit("three", "docs/NOTES.md");
    const change = branchChange(r.dir, "main");
    assert.equal(change.full, false);
    assert.equal(change.sha, r.start, "the resolved base is the commit the branch left");
    assert.equal(change.commits, 3);
    assert.deepEqual(change.files, ["app/prototypes/motion-tuner/prototype.tsx", "components/review/plans.ts", "docs/NOTES.md"], "all three commits, not only the last");
    assert.deepEqual(change.uncommitted, []);
    assert.deepEqual(selectForChange(change.files).groups, ["platform", "sign-in", "stockroom", "motion-tuner", "motion-tuner-workbench", "review", "records"]);
  } finally {
    r.done();
  }
});

test("staged, unstaged and untracked files all count, with the commits", () => {
  const r = repo();
  try {
    r.commit("one", "components/review/plans.ts");
    r.write("docs/staged.md");
    r.git("add", "docs/staged.md");
    r.write("README.md", "changed, not staged");
    r.write("new-folder/untracked.txt");
    const change = branchChange(r.dir, "main");
    assert.deepEqual(change.uncommitted.sort(), ["README.md", "docs/staged.md", "new-folder/untracked.txt"]);
    assert.deepEqual(change.files, ["README.md", "components/review/plans.ts", "docs/staged.md", "new-folder/untracked.txt"]);
    const choice = selectForChange(change.files);
    assert.equal(choice.full, true, "an untracked file nobody knows means the whole verification");
    assert.deepEqual(choice.because, ["new-folder/untracked.txt"]);
  } finally {
    r.done();
  }
});

test("a committed file check:fast doesn't know means the whole verification, even three commits back", () => {
  const r = repo();
  try {
    r.commit("one", "lib/region.mjs");
    r.commit("two", "docs/a.md");
    r.commit("three", "docs/b.md");
    const choice = selectForChange(branchChange(r.dir, "main").files);
    assert.equal(choice.full, true);
    assert.deepEqual(choice.because, ["lib/region.mjs"]);
  } finally {
    r.done();
  }
});

test("a base that can't be resolved, and a branch with nothing changed, both mean the whole verification", () => {
  const r = repo();
  try {
    const none = branchChange(r.dir, "main");
    assert.equal(none.full, true, "no changed file is not proof that little needs checking");
    assert.match(none.why, new RegExp("no file differs from the base " + r.start));
    const missing = branchChange(r.dir, "origin/main");
    assert.equal(missing.full, true);
    assert.match(missing.why, /"origin\/main" can't be resolved/);
    assert.equal(branchChange(path.join(r.dir, "no-such-folder"), "main").full, true, "not a repository");
  } finally {
    r.done();
  }
});

test("check:fast passes the base on to check:full, and never drops it", () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL("./check-fast.mjs", import.meta.url)), "--dry-run", "--base", "no-such-branch"], { encoding: "utf8", env: { ...process.env, CI: "" } });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /"no-such-branch" can't be resolved.*so this runs check:full/s);
  assert.match(run.stdout, /Would run: node scripts\/check-full\.mjs --base no-such-branch/);
  const source = readFileSync(new URL("./check-fast.mjs", import.meta.url), "utf8");
  assert.match(source, /node\("check-full\.mjs", "--base", base\)/, "the fallback always names the base");
  assert.doesNotMatch(source, /HEAD~1/, "never the last commit alone");
});
