// Runs the first part of `npm run finish` (files, entry number, updatedAt)
// in throwaway git repositories, never in this one. The later steps are the
// existing commands, which have their own tests.
//
//   npm run test:tools
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { docProblems, prepare } from "./lib/finish.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "trail-finish-"));
after(() => fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5 }));

// Ignore the developer's own git settings (signing, hooks) and any GIT_DIR.
const emptyConfig = path.join(TMP, "gitconfig");
fs.writeFileSync(emptyConfig, "");
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_"))),
  GIT_CONFIG_GLOBAL: emptyConfig,
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};

const OLD = "2026-01-01T00:00:00.000Z";
const NOW = new Date("2026-03-01T12:00:00.000Z");
const DOC = ["# Title", "What It Does", "Architecture", "Frontend", "Key Dependencies", "Component Tree", "Error Handling", "File Structure"]
  .map((name, index) => (index === 0 ? name : `## ${name}\n\ntext`))
  .join("\n\n");

let count = 0;
class Repo {
  constructor() {
    this.dir = path.join(TMP, `repo-${count++}`);
  }
  git(...args) {
    return execFileSync("git", args, { cwd: this.dir, env, encoding: "utf8", stdio: "pipe" });
  }
  write(file, content) {
    const full = path.join(this.dir, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  read(file) {
    return fs.readFileSync(path.join(this.dir, file), "utf8");
  }
  metadata(slug, extra = {}) {
    const data = { title: slug, description: "", tags: [], createdAt: "2026-01-01", updatedAt: OLD, hidden: false, public: false, ...extra };
    this.write(`app/prototypes/${slug}/metadata.json`, JSON.stringify(data, null, 2) + "\n");
  }
  /** A complete prototype folder. */
  prototype(slug, extra) {
    this.metadata(slug, extra);
    for (const file of ["prototype.tsx", "page.tsx"]) this.write(`app/prototypes/${slug}/${file}`, "export default 1;\n");
    this.write(`app/prototypes/${slug}/HOW_IT_WORKS.md`, DOC);
  }
  commit() {
    this.git("add", "-A");
    this.git("commit", "-q", "-m", "change");
  }
  /** Everything the command may write, to prove a run left it alone. */
  snapshot() {
    const files = fs.readdirSync(this.dir, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile() && !entry.parentPath.includes(".git"));
    return Object.fromEntries(files.map((entry) => [path.join(entry.parentPath, entry.name), fs.readFileSync(path.join(entry.parentPath, entry.name), "utf8")]));
  }
  prepare(slug, options = {}) {
    // git is found through this process's environment; the test's own is set for the commits above.
    return prepare({ root: this.dir, slug, write: true, now: NOW, ...options });
  }
}

/** `main` holds prototypes alpha (№ 1) and beta (№ 2), and № 3 is retired; a `feature` branch is checked out. */
function setup() {
  const repo = new Repo();
  for (const slug of ["alpha", "beta"]) repo.prototype(slug);
  repo.write("lib/entry-numbers.json", JSON.stringify({ next: 4, entries: { alpha: 1, beta: 2 }, retired: { gone: 3 } }, null, 2) + "\n");
  repo.git("init", "-q", "-b", "main");
  repo.commit();
  repo.git("checkout", "-q", "-b", "feature");
  return repo;
}
const register = (repo) => JSON.parse(repo.read("lib/entry-numbers.json"));
const updatedAt = (repo, slug) => JSON.parse(repo.read(`app/prototypes/${slug}/metadata.json`)).updatedAt;

test("a new prototype gets the next number; nothing else changes", () => {
  const repo = setup();
  repo.prototype("gamma", { updatedAt: "2026-02-20T09:00:00.000Z" });
  const beta = repo.read("app/prototypes/beta/metadata.json");
  const result = repo.prepare("gamma");
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.changes, ["entry number № 004 given to gamma"]);
  assert.deepEqual(register(repo), { next: 5, entries: { alpha: 1, beta: 2, gamma: 4 }, retired: { gone: 3 } });
  // A new prototype's own updatedAt is kept, and other prototypes are untouched.
  assert.equal(updatedAt(repo, "gamma"), "2026-02-20T09:00:00.000Z");
  assert.equal(repo.read("app/prototypes/beta/metadata.json"), beta);
});

test("running it again changes nothing", () => {
  const repo = setup();
  repo.prototype("gamma");
  repo.prepare("gamma");
  const before = repo.snapshot();
  const again = repo.prepare("gamma");
  assert.deepEqual([again.problems, again.changes, again.wrote], [[], [], false]);
  assert.match(again.notes.join("\n"), /№ 004, unchanged/);
  assert.deepEqual(repo.snapshot(), before);
});

test("a dry run says what it would do and writes nothing", () => {
  const repo = setup();
  repo.prototype("gamma");
  repo.write("app/prototypes/alpha/data.ts", "changed");
  const before = repo.snapshot();
  assert.deepEqual(repo.prepare("gamma", { write: false }).changes, ["entry number № 004 given to gamma"]);
  assert.match(repo.prepare("alpha", { write: false }).changes[0], /^updatedAt bumped/);
  assert.deepEqual(repo.snapshot(), before);
});

test("an edited prototype has its updatedAt bumped once; its number and key order stay", () => {
  const repo = setup();
  repo.write("app/prototypes/alpha/data.ts", "changed");
  const result = repo.prepare("alpha");
  assert.deepEqual(result.changes, [`updatedAt bumped to ${NOW.toISOString()}`]);
  const metadata = JSON.parse(repo.read("app/prototypes/alpha/metadata.json"));
  assert.deepEqual(Object.keys(metadata), ["title", "description", "tags", "createdAt", "updatedAt", "hidden", "public"]);
  assert.deepEqual({ ...metadata, updatedAt: OLD }, { title: "alpha", description: "", tags: [], createdAt: "2026-01-01", updatedAt: OLD, hidden: false, public: false });
  assert.equal(updatedAt(repo, "beta"), OLD);
  assert.equal(register(repo).entries.alpha, 1);

  // A second run, later, doesn't bump it again.
  const again = repo.prepare("alpha", { now: new Date("2026-04-01T00:00:00.000Z") });
  assert.deepEqual(again.changes, []);
  assert.equal(updatedAt(repo, "alpha"), NOW.toISOString());
});

test("an unchanged prototype is left exactly as it is", () => {
  const repo = setup();
  const before = repo.snapshot();
  const result = repo.prepare("beta");
  assert.deepEqual([result.problems, result.changes], [[], []]);
  assert.deepEqual(repo.snapshot(), before);
});

test("with --base, an edit already committed on the branch still needs its bump", () => {
  const repo = setup();
  repo.write("app/prototypes/alpha/data.ts", "changed");
  repo.commit();
  assert.deepEqual(repo.prepare("alpha").changes, [], "compared with the last commit, nothing changed");
  assert.match(repo.prepare("alpha", { base: "main" }).changes[0], /^updatedAt bumped/);
  assert.match(repo.prepare("alpha", { base: "no-such-branch" }).problems[0], /Can't compare with base/);
});

test("missing files and documentation sections are named, and nothing is written", () => {
  const repo = setup();
  repo.metadata("gamma");
  repo.write("app/prototypes/gamma/page.tsx", "export default 1;\n");
  repo.write("app/prototypes/gamma/HOW_IT_WORKS.md", "# Gamma\n\n## What It Does\n\nA thing.\n\n## Architecture\n");
  const before = repo.snapshot();
  const { problems, wrote } = repo.prepare("gamma");
  assert.equal(wrote, false);
  assert.deepEqual(problems, [
    "app/prototypes/gamma/prototype.tsx is missing",
    "app/prototypes/gamma/HOW_IT_WORKS.md has no section called: Key Dependencies, Component Tree, Error Handling, File Structure, Frontend / API",
  ]);
  // The number it would have had is not given out while problems remain.
  assert.deepEqual(repo.snapshot(), before);

  fs.rmSync(path.join(repo.dir, "app/prototypes/gamma/HOW_IT_WORKS.md"));
  assert.ok(repo.prepare("gamma").problems.includes("app/prototypes/gamma/HOW_IT_WORKS.md is missing"));
});

test("documentation sections: any heading level and case; Frontend or API or both", () => {
  assert.deepEqual(docProblems(DOC), []);
  assert.deepEqual(docProblems(DOC.replace("## Frontend", "### frontend / api")), []);
  assert.deepEqual(docProblems(DOC.replace("## Frontend", "## API")), []);
  assert.deepEqual(docProblems(""), ["HOW_IT_WORKS.md is empty"]);
  // A heading inside a code block is not a section.
  assert.match(docProblems(DOC.replace("## Architecture", "```\n## Architecture\n```"))[0], /no section called: Architecture/);
});

test("a new prototype must start private and listed", () => {
  const repo = setup();
  repo.prototype("gamma", { public: true });
  assert.match(repo.prepare("gamma").problems.join("\n"), /a new prototype starts with "hidden": false and "public": false/);
  assert.equal(register(repo).next, 4);
  // An existing prototype the owner made public is not questioned.
  const other = setup();
  other.metadata("alpha", { public: true, updatedAt: "2026-02-01T00:00:00.000Z" });
  assert.deepEqual(other.prepare("alpha").problems, []);
});

test("a retired slug, an unknown slug and a broken neighbour are refused", () => {
  const repo = setup();
  repo.prototype("gone");
  assert.match(repo.prepare("gone").problems.join("\n"), /gone was removed with № 003/);
  assert.match(repo.prepare("delta").problems[0], /No prototype "delta" in app\/prototypes \(there: alpha, beta, gone\)/);

  // Another prototype with invalid metadata: reported, and gamma gets no number yet.
  const other = setup();
  other.prototype("gamma");
  other.write("app/prototypes/beta/metadata.json", "{}");
  const { problems, wrote } = other.prepare("gamma");
  assert.ok(problems.length > 0 && problems.every((problem) => /beta/.test(problem)), problems.join("\n"));
  assert.equal(wrote, false);
  assert.equal(register(other).next, 4);
});

test("another prototype without a number is reported, not numbered, and doesn't block this one", () => {
  const repo = setup();
  repo.prototype("gamma");
  repo.prototype("delta");
  const { problems, notes } = repo.prepare("gamma");
  assert.deepEqual(problems, []);
  assert.ok(notes.includes("still to fix: app/prototypes/delta: has no entry number (run: npm run number -- delta)"), notes.join("\n"));
  assert.deepEqual(register(repo).entries, { alpha: 1, beta: 2, gamma: 4 });
  // Then the other: each keeps the number it was given.
  assert.deepEqual(repo.prepare("delta").problems, []);
  assert.deepEqual(register(repo), { next: 6, entries: { alpha: 1, beta: 2, gamma: 4, delta: 5 }, retired: { gone: 3 } });
});

test("the command line: --check reports and exits 0; problems and bad arguments exit 1", () => {
  const repo = setup();
  for (const entry of ["scripts/finish-prototype.mjs", "scripts/lib", "lib/metadata.mjs", "lib/prototype-discovery.mjs", "lib/thumbnail-name.mjs", "lib/entry-numbers.mjs", "lib/markdown.mjs"]) {
    fs.cpSync(path.join(ROOT, entry), path.join(repo.dir, entry), { recursive: true });
  }
  repo.prototype("gamma");
  const before = repo.snapshot();
  const run = (...args) => {
    const done = spawnSync(process.execPath, ["scripts/finish-prototype.mjs", ...args], { cwd: repo.dir, env, encoding: "utf8" });
    return { status: done.status, output: done.stdout + done.stderr };
  };

  const dry = run("gamma", "--check");
  assert.equal(dry.status, 0, dry.output);
  assert.match(dry.output, /would: entry number № 004 given to gamma/);
  assert.match(dry.output, /would: capture thumbnails\/gamma-light\.webp and thumbnails\/gamma-dark\.webp/);
  assert.match(dry.output, /Nothing was changed/);

  fs.rmSync(path.join(repo.dir, "app/prototypes/gamma/prototype.tsx"));
  const broken = run("gamma"); // without --check: it must stop before any later step
  assert.equal(broken.status, 1, broken.output);
  assert.match(broken.output, /✗ app\/prototypes\/gamma\/prototype\.tsx is missing/);
  assert.match(broken.output, /not done yet: entry number № 004/);
  assert.doesNotMatch(broken.output, /▸ 1\//);
  repo.write("app/prototypes/gamma/prototype.tsx", "export default 1;\n");

  for (const [args, pattern] of [[[], /Usage: npm run finish/], [["a", "b"], /Usage: npm run finish/], [["gamma", "--force"], /Unknown option --force/], [["../alpha", "--check"], /No prototype "\.\.\/alpha"/]]) {
    const bad = run(...args);
    assert.equal(bad.status, 1, bad.output);
    assert.match(bad.output, pattern);
  }
  assert.deepEqual(repo.snapshot(), before);
});
