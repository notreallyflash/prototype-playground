#!/usr/bin/env node
// 1. Every folder in app/prototypes is a valid prototype whose metadata.json
//    has exactly the brief's fields (same rules the app build uses).
// 2. Any prototype whose files changed since HEAD (staged, unstaged or new
//    files) has a newer updatedAt than the committed one.
//
//   npm run check:metadata
import { execFileSync } from "node:child_process";
import { ROOT, discover } from "./lib/prototypes.mjs";

const { prototypes, errors } = discover();
const problems = [...errors];

function git(...args) {
  return execFileSync("git", args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
}

function changedPrototypeSlugs() {
  const files = [
    ...git("diff", "--name-only", "HEAD", "--", "app/prototypes").split("\n"),
    ...git("ls-files", "--others", "--exclude-standard", "--", "app/prototypes").split("\n"),
  ];
  const changed = new Set();
  for (const file of files) {
    const match = /^app\/prototypes\/([^/]+)\//.exec(file.trim());
    if (match) changed.add(match[1]);
  }
  return changed;
}

function committedUpdatedAt(slug) {
  try {
    return JSON.parse(git("show", `HEAD:app/prototypes/${slug}/metadata.json`)).updatedAt ?? null;
  } catch {
    return null; // new prototype, nothing committed yet
  }
}

let changed = null;
try {
  git("rev-parse", "--verify", "HEAD");
  changed = changedPrototypeSlugs();
} catch {
  console.warn("! git history unavailable, skipping the updatedAt bump check");
}

if (changed) {
  for (const { slug, metadata } of prototypes) {
    if (!changed.has(slug)) continue;
    const before = committedUpdatedAt(slug);
    if (before === null) continue;
    if (!(Date.parse(metadata.updatedAt) > Date.parse(before))) {
      problems.push(
        `app/prototypes/${slug}: files changed but updatedAt was not bumped (run: npm run touch -- ${slug})`,
      );
    }
  }
}

if (problems.length > 0) {
  console.error("Metadata check failed:\n" + problems.map((p) => `  ✗ ${p}`).join("\n"));
  process.exit(1);
}
const n = prototypes.length;
console.log(`✓ metadata OK (${n} prototype${n === 1 ? "" : "s"})`);
