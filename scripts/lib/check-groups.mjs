// Which groups of browser checks a run covers, in what order, how long each
// took and what the run may claim. No browser and no server here: check-ui.mjs
// supplies the runners, and check-groups.test.mjs tests this file by itself.
//
// A run with no selection is the whole suite, as before. A run that leaves
// any group out is PARTIAL and says so in its summary line: it is never
// release evidence.
import { parseArgs } from "./prototypes.mjs";

/**
 * Every group, in the order a full run takes them. `needs` names the
 * prototypes a group is about: without them (a fixture build) it doesn't
 * apply, which is not the same as being left out.
 */
export const GROUPS = [
  { name: "platform", needs: [], about: "every prototype's page, its documentation, themes, the gallery" },
  { name: "sign-in", needs: [], about: "the sign-in page, signed out" },
  { name: "identity", needs: [], about: "Field Notes: focus, contrast, type, states" },
  { name: "gallery-links", needs: [], about: "the way back to the gallery, and Trail's frame" },
  { name: "review", needs: [], about: "Review Mode" },
  { name: "records", needs: [], about: "each prototype's record, and the stage on every card" },
  { name: "motion-tuner", needs: ["motion-tuner"], about: "Motion Tuner's controls" },
  { name: "motion-tuner-workbench", needs: ["motion-tuner"], about: "Motion Tuner's workbench" },
  { name: "nightwire", needs: ["nightwire", "nightwire-tuner"], about: "Nightwire with its look" },
  { name: "nightwire-tuner", needs: ["nightwire-tuner"], about: "Nightwire Tuner" },
  { name: "atrium", needs: ["meeting-room"], about: "Atrium" },
  { name: "prism", needs: ["prism"], about: "Prism: the five puzzles, keyboard, progress" },
  { name: "nightwire-daily", needs: ["nightwire"], about: "Nightwire, day to day" },
  { name: "stockroom", needs: ["stockroom"], about: "Stockroom's basic checks: API, workflows, states, table" },
  { name: "stockroom-reliability", needs: ["stockroom"], about: "Stockroom under lost answers, races and sign-out; the long one" },
  { name: "lan", needs: ["stockroom"], about: "Stockroom on a plain-HTTP LAN address, with its own server" },
];
export const RELIABILITY = "stockroom-reliability";
const PREFIX = "reliability:";
const names = GROUPS.map((group) => group.name);

export const USAGE = [
  "Usage: npm run check:ui -- [--no-build] [--port <n>] [--only <groups>] [--skip-reliability]",
  `  groups: ${names.join(", ")}`,
  `  one part of ${RELIABILITY}: ${PREFIX}<name>, such as ${PREFIX}signOutChecks`,
  "  With --only or --skip-reliability the run is partial, and says so.",
].join("\n");

/**
 * The command line, checked. `only` is null for everything, or the groups
 * asked for; `parts` is null for all of the reliability group, or the parts
 * of it asked for.
 * @param {string[]} argv
 * @param {string[]} reliabilityNames the parts of stockroom-reliability, by name
 */
export function parseCheckArgs(argv, reliabilityNames = []) {
  const args = parseArgs(argv, { flags: ["no-build", "skip-reliability"], options: ["port", "only"] });
  if (args.positional.length > 0) throw new Error(`Unexpected argument ${args.positional[0]}`);
  const port = Number(args.options.port?.at(-1) ?? "3110");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("--port must be a whole number from 1 to 65535");

  const skipReliability = args.flags.has("skip-reliability");
  let only = null;
  let parts = null;
  if (args.options.only) {
    const asked = args.options.only.flatMap((value) => value.split(",")).map((name) => name.trim());
    if (asked.some((name) => name === "")) throw new Error("--only needs group names, separated by commas");
    only = new Set();
    for (const name of asked) {
      if (name.startsWith(PREFIX)) {
        const part = name.slice(PREFIX.length);
        if (!reliabilityNames.includes(part)) throw new Error(`Unknown part of ${RELIABILITY}: "${part}". It has: ${reliabilityNames.join(", ")}`);
        only.add(RELIABILITY);
        (parts ??= new Set()).add(part);
      } else if (names.includes(name)) {
        only.add(name);
      } else {
        throw new Error(`Unknown group "${name}". The groups are: ${names.join(", ")}`);
      }
    }
    // The whole group asked for by name wins over a part of it.
    if (asked.includes(RELIABILITY)) parts = null;
    if (skipReliability && only.has(RELIABILITY)) throw new Error(`--skip-reliability and --only ${RELIABILITY} contradict each other`);
  }
  return { noBuild: args.flags.has("no-build"), port, skipReliability, only: only && names.filter((name) => only.has(name)), parts: parts && reliabilityNames.filter((name) => parts.has(name)) };
}

/**
 * What a run will do. `run` keeps the full run's order. `skipped` is every
 * group left out by choice, with why; `absent` is every group whose prototype
 * this build doesn't have. Only `skipped` makes a run partial.
 * @param {{ only: string[] | null, parts: string[] | null, skipReliability: boolean }} selection
 * @param {string[]} slugs the prototypes in this build
 * @param {string[]} reliabilityNames
 */
export function planRun({ only, parts, skipReliability }, slugs, reliabilityNames = []) {
  const run = [];
  const skipped = [];
  const absent = [];
  for (const group of GROUPS) {
    const missing = group.needs.filter((slug) => !slugs.includes(slug));
    // The reliability group is counted part by part, run or skipped, so "n of m groups" means the same in every run.
    const entries = group.name === RELIABILITY ? reliabilityNames.map((part) => `${RELIABILITY} / ${part}`) : [group.name];
    const leaveOut = (reason) => skipped.push(...entries.map((name) => ({ name, reason })));
    if (missing.length > 0 && (!only || only.includes(group.name))) absent.push({ name: group.name, reason: `no ${missing.join(" or ")} in this build` });
    else if (only && !only.includes(group.name)) leaveOut("not in --only");
    else if (skipReliability && group.name === RELIABILITY) leaveOut("--skip-reliability");
    else if (group.name === RELIABILITY) {
      const chosen = parts ?? reliabilityNames;
      for (const part of reliabilityNames) {
        if (chosen.includes(part)) run.push({ name: `${RELIABILITY} / ${part}`, group: RELIABILITY, part });
        else skipped.push({ name: `${RELIABILITY} / ${part}`, reason: "not in --only" });
      }
    } else run.push({ name: group.name, group: group.name });
  }
  return { run, skipped, absent, partial: skipped.length > 0 };
}

/**
 * Runs the planned groups one after another, never together. A group that
 * throws is recorded as failed and the next one runs, as long as `healthy`
 * says the server and browser still answer: if they don't, the run stops, and
 * the groups after it are reported as not run, not as failures of their own.
 *
 * @param {{ name: string, group: string, part?: string }[]} run
 * @param {object} tools
 * @param {(entry: object) => Promise<void>} tools.execute runs one group; its checks call `record`
 * @param {(entry: object) => Promise<void>} [tools.cleanup] after a group threw, puts shared state back; may throw
 * @param {() => Promise<boolean>} tools.healthy
 * @param {(entry: object) => void} [tools.begin] called before each group, so checks can be counted against it
 * @param {() => { checks: number, failed: number }} tools.tally the checks recorded since `begin`
 * @param {() => number} [tools.now]
 */
export async function runGroups(run, { execute, cleanup, healthy, begin, tally, now = () => performance.now() }) {
  const results = [];
  let stopped = null;
  for (const entry of run) {
    if (stopped) {
      results.push({ name: entry.name, status: "not run", ms: 0, checks: 0, failed: 0, error: null });
      continue;
    }
    begin?.(entry);
    const started = now();
    let error = null;
    try {
      await execute(entry);
    } catch (thrown) {
      error = thrown instanceof Error ? thrown : new Error(String(thrown));
    }
    const ms = now() - started;
    const { checks, failed } = tally();
    results.push({ name: entry.name, status: error ? "stopped" : failed > 0 ? "failed" : "passed", ms, checks, failed, error: error && firstLine(error.message) });
    if (error) {
      let usable = false;
      try {
        usable = await healthy();
        if (usable) await cleanup?.(entry);
      } catch {
        usable = false;
      }
      if (!usable) stopped = entry.name;
    }
  }
  return { results, stopped };
}

const firstLine = (text) => String(text).split("\n")[0].slice(0, 300);

export function seconds(ms) {
  const s = ms / 1000;
  return s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${s.toFixed(1)} s`;
}

/**
 * The end of a run, as lines to print, and whether it passed. The last line
 * is the one to quote as evidence: it starts "check:ui passed" or "check:ui
 * FAILED" for a whole run, exactly as before, and "check:ui PARTIAL" for any
 * other, so a partial run can't be quoted as a whole one.
 */
export function summarize({ results, stopped, plan, version, at, totalMs }) {
  const checks = results.reduce((n, r) => n + r.checks, 0);
  const failed = results.reduce((n, r) => n + r.failed, 0);
  const stoppedGroups = results.filter((r) => r.status === "stopped");
  const notRun = results.filter((r) => r.status === "not run");
  const ok = failed === 0 && stoppedGroups.length === 0 && notRun.length === 0;
  const width = Math.max(5, ...results.map((r) => r.name.length));
  const lines = ["", "Groups:"];
  for (const r of results) {
    const detail = r.status === "not run" ? "" : `${String(r.checks - r.failed).padStart(4)}/${String(r.checks).padEnd(4)} ${seconds(r.ms).padStart(12)}`;
    lines.push(`  ${r.status.toUpperCase().padEnd(8)} ${r.name.padEnd(width)} ${detail}`.trimEnd());
    if (r.error) lines.push(`           stopped by an error, not by a check: ${r.error}`);
  }
  if (stopped) lines.push("", `The server or the browser stopped answering after "${stopped}". The ${notRun.length} ${notRun.length === 1 ? "group" : "groups"} after it did not run; they are not failures of their own.`);
  if (plan.absent.length > 0) lines.push("", "Not in this build:", ...plan.absent.map((s) => `  ${s.name} (${s.reason})`));
  if (plan.skipped.length > 0) lines.push("", `Skipped, ${plan.skipped.length} ${plan.skipped.length === 1 ? "group" : "groups"}:`, ...plan.skipped.map((s) => `  ${s.name} (${s.reason})`));
  const tail = `Chromium ${version}, ${at}`;
  // A group that stopped ran only some of its checks: the count alone would read as a clean score.
  const cut = stoppedGroups.length + notRun.length;
  const counts = `${checks - failed}/${checks} checks${cut > 0 ? `, ${cut} ${cut === 1 ? "group" : "groups"} stopped or not run` : ""}`;
  if (plan.partial) {
    lines.push("", `check:ui PARTIAL ${ok ? "passed" : "FAILED"}: ${counts} in ${results.length - notRun.length} of ${results.length + plan.skipped.length} groups, ${seconds(totalMs)}, ${tail}`);
    lines.push("This is not the whole suite and is not release evidence. Run `npm run check:ui` with no selection for that.");
  } else {
    lines.push("", `check:ui ${ok ? "passed" : "FAILED"}: ${counts}, ${tail}`);
    lines.push(`Whole suite, ${results.length} groups, ${seconds(totalMs)}.`);
  }
  return { lines, ok, checks, failed };
}
