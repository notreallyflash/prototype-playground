// Runs a list of commands in order, says how long each took, and ends with a
// table. Shared by finish, check:fast and check:full.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { seconds } from "./check-groups.mjs";

/** A script in scripts/, run with this Node. */
export const node = (script, ...rest) => ({ command: process.execPath, args: [path.join("scripts", script), ...rest], shell: false });
/** An npm script. Through the shell (npm is a .cmd file on Windows); nothing typed by the caller is in it. */
export const npm = (name) => ({ command: `npm run --silent ${name}`, args: [], shell: true });

/**
 * @param {{ label: string, command: string, args: string[], shell: boolean }[]} steps
 * @param {{ root: string, run?: Function, now?: () => number, log?: (line: string) => void }} options
 * @returns {{ results: { label: string, status: "passed" | "failed" | "not run", ms: number }[], failed: string | null }}
 *   It stops at the first step that fails; the steps after it are "not run".
 */
export function runSteps(steps, { root, run = spawnSync, now = () => performance.now(), log = console.log }) {
  const results = [];
  let failed = null;
  for (const [index, step] of steps.entries()) {
    if (failed) {
      results.push({ label: step.label, status: "not run", ms: 0 });
      continue;
    }
    log(`\n▸ ${index + 1}/${steps.length} ${step.label}`);
    const started = now();
    const done = run(step.command, step.args, { cwd: root, stdio: "inherit", shell: step.shell });
    const ms = now() - started;
    const ok = done.status === 0;
    results.push({ label: step.label, status: ok ? "passed" : "failed", ms });
    log(`  ${ok ? "✓" : "✗"} ${step.label}: ${seconds(ms)}`);
    if (!ok) failed = step.label;
  }
  return { results, failed };
}

/** The table at the end: every step, what became of it and how long it took. */
export function stepTable(results) {
  const width = Math.max(...results.map((r) => r.label.length));
  const total = results.reduce((ms, r) => ms + r.ms, 0);
  return [
    "Steps:",
    ...results.map((r) => `  ${r.status.toUpperCase().padEnd(8)} ${r.label.padEnd(width)} ${r.status === "not run" ? "" : seconds(r.ms).padStart(12)}`.trimEnd()),
    `  ${"".padEnd(8)} ${"total".padEnd(width)} ${seconds(total).padStart(12)}`,
  ];
}
