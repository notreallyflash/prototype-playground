// Runs check-metadata.mjs in throwaway git repositories, never in this one.
//
//   npm run test:metadata
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "trail-metadata-"));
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
const NEW = "2026-02-01T00:00:00.000Z";

let count = 0;
const newFolder = () => path.join(TMP, `repo-${count++}`);

class Repo {
  constructor(dir) {
    this.dir = dir;
  }
  git(...args) {
    return execFileSync("git", args, { cwd: this.dir, env, encoding: "utf8", stdio: "pipe" });
  }
  write(file, content) {
    const full = path.join(this.dir, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  remove(file) {
    fs.rmSync(path.join(this.dir, file), { recursive: true });
  }
  metadata(slug, updatedAt, extra = {}) {
    const data = { title: slug, description: "", tags: [], createdAt: "2026-01-01", updatedAt, hidden: false, public: false, ...extra };
    this.write(`app/prototypes/${slug}/metadata.json`, JSON.stringify(data));
  }
  register(data) {
    this.write("lib/entry-numbers.json", typeof data === "string" ? data : JSON.stringify(data, null, 2));
  }
  readRegister() {
    return JSON.parse(fs.readFileSync(path.join(this.dir, "lib/entry-numbers.json"), "utf8"));
  }
  number(...args) {
    const run = spawnSync(process.execPath, ["scripts/number-prototype.mjs", ...args], { cwd: this.dir, env, encoding: "utf8" });
    return { status: run.status, output: run.stdout + run.stderr };
  }
  commit() {
    this.git("add", "-A");
    this.git("commit", "-q", "-m", "change");
  }
  check(...args) {
    const run = spawnSync(process.execPath, ["scripts/check-metadata.mjs", ...args], { cwd: this.dir, env, encoding: "utf8" });
    return { status: run.status, output: run.stdout + run.stderr };
  }
}

/** `main` holds prototypes alpha and beta; a `feature` branch is checked out. */
function setup() {
  const repo = new Repo(newFolder());
  for (const entry of ["scripts/check-metadata.mjs", "scripts/number-prototype.mjs", "scripts/lib", "lib/metadata.mjs", "lib/prototype-discovery.mjs", "lib/thumbnail-name.mjs", "lib/entry-numbers.mjs"]) {
    fs.cpSync(path.join(ROOT, entry), path.join(repo.dir, entry), { recursive: true });
  }
  for (const slug of ["alpha", "beta"]) {
    repo.metadata(slug, OLD);
    repo.write(`app/prototypes/${slug}/data.ts`, "1");
  }
  repo.register({ next: 3, entries: { alpha: 1, beta: 2 }, retired: {} });
  repo.git("init", "-q", "-b", "main");
  repo.commit();
  repo.git("checkout", "-q", "-b", "feature");
  return repo;
}

/** What actions/checkout gives a pull_request job: the merge commit, depth 2. */
function pullRequestCheckout(repo) {
  repo.git("checkout", "-q", "--detach", "main");
  repo.git("merge", "-q", "--no-ff", "-m", "merge", "feature");
  repo.git("branch", "pr-merge");
  const dir = newFolder();
  repo.git("clone", "-q", "--depth", "2", "--branch", "pr-merge", pathToFileURL(repo.dir).href, dir);
  return new Repo(dir);
}

function passes({ status, output }) {
  assert.equal(status, 0, output);
  assert.match(output, /metadata OK/);
}
function fails({ status, output }, pattern) {
  assert.equal(status, 1, output);
  assert.match(output, pattern);
}
const NOT_BUMPED = /alpha: files changed but updatedAt was not bumped/;

describe("branch compared with --base", () => {
  test("committed change without a bump fails, and names only that prototype", () => {
    const repo = setup();
    repo.write("app/prototypes/alpha/data.ts", "2");
    repo.commit();
    const result = repo.check("--base", "main");
    fails(result, NOT_BUMPED);
    assert.doesNotMatch(result.output, /beta/);
    passes(repo.check()); // why --base exists: nothing is uncommitted
  });

  test("committed change with a bump passes", () => {
    const repo = setup();
    repo.write("app/prototypes/alpha/data.ts", "2");
    repo.metadata("alpha", NEW);
    repo.commit();
    passes(repo.check("--base", "main"));
  });

  test("an older updatedAt fails", () => {
    const repo = setup();
    repo.metadata("alpha", "2025-12-01T00:00:00.000Z");
    repo.commit();
    fails(repo.check("--base", "main"), NOT_BUMPED);
  });

  test("uncommitted change on top of the branch fails", () => {
    const repo = setup();
    repo.write("app/prototypes/alpha/new.ts", "1");
    fails(repo.check("--base", "main"), NOT_BUMPED);
  });

  test("deleting or moving a file out without a bump fails", () => {
    const repo = setup();
    repo.remove("app/prototypes/alpha/data.ts");
    repo.write("app/prototypes/beta/moved.ts", "1");
    repo.metadata("beta", NEW);
    repo.commit();
    fails(repo.check("--base", "main"), NOT_BUMPED);
  });

  test("a non-ASCII file name is still noticed", () => {
    const repo = setup();
    repo.write("app/prototypes/alpha/é.ts", "1");
    repo.commit();
    fails(repo.check("--base", "main"), NOT_BUMPED);
  });

  test("adding, removing and unrelated changes pass", () => {
    const repo = setup();
    repo.metadata("gamma", OLD);
    repo.remove("app/prototypes/beta");
    repo.register({ next: 4, entries: { alpha: 1, gamma: 3 }, retired: { beta: 2 } });
    repo.write("README.md", "hello");
    repo.commit();
    passes(repo.check("--base", "main"));
  });

  test("newer work on the base branch is not blamed on this one", () => {
    const repo = setup();
    repo.write("README.md", "hello");
    repo.commit();
    repo.git("checkout", "-q", "main");
    repo.write("app/prototypes/alpha/data.ts", "2");
    repo.metadata("alpha", NEW);
    repo.commit();
    repo.git("checkout", "-q", "feature");
    passes(repo.check("--base", "main"));
  });

  test("invalid metadata fails", () => {
    const repo = setup();
    repo.metadata("alpha", NEW, { owner: "me" });
    repo.commit();
    fails(repo.check("--base", "main"), /unknown key "owner"/);
  });

  test("a base that can't be used fails instead of skipping", () => {
    const repo = setup();
    fails(repo.check("--base", "nope"), /Can't compare with base "nope"/);
    fails(repo.check("--base"), /--base needs a value/);
  });
});

describe("pull request checkout in CI (--base HEAD^1)", () => {
  for (const bumped of [false, true]) {
    test(`${bumped ? "with" : "without"} a bump ${bumped ? "passes" : "fails"}, also when main moved on`, () => {
      const repo = setup();
      repo.write("app/prototypes/alpha/data.ts", "2");
      if (bumped) repo.metadata("alpha", NEW);
      repo.commit();
      repo.git("checkout", "-q", "main");
      repo.write("app/prototypes/beta/data.ts", "2"); // unbumped, but not this PR's doing
      repo.commit();
      const result = pullRequestCheckout(repo).check("--base", "HEAD^1");
      if (bumped) return passes(result);
      fails(result, NOT_BUMPED);
      assert.doesNotMatch(result.output, /beta/);
    });
  }
});

describe("without --base (local default)", () => {
  test("uncommitted change fails until bumped", () => {
    const repo = setup();
    repo.write("app/prototypes/alpha/data.ts", "2");
    fails(repo.check(), NOT_BUMPED);
    repo.metadata("alpha", NEW);
    passes(repo.check());
  });
});

describe("entry numbers (lib/entry-numbers.json)", () => {
  test("a new prototype without a number fails, naming the command; the script fixes it", () => {
    const repo = setup();
    repo.metadata("gamma", OLD);
    repo.commit();
    fails(repo.check("--base", "main"), /app\/prototypes\/gamma: has no entry number \(run: npm run number -- gamma\)/);
    const run = repo.number("gamma");
    assert.equal(run.status, 0, run.output);
    assert.match(run.output, /gamma: № 003/);
    assert.deepEqual(repo.readRegister(), { next: 4, entries: { alpha: 1, beta: 2, gamma: 3 }, retired: {} });
    repo.commit();
    passes(repo.check("--base", "main"));
  });

  test("the script refuses a slug that has a number, a retired slug, and an unknown folder", () => {
    const repo = setup();
    assert.match(repo.number("alpha").output, /alpha already has № 001/);
    assert.match(repo.number("nope").output, /No prototype "nope"/);
    repo.register({ next: 4, entries: { alpha: 1, beta: 2 }, retired: { gamma: 3 } });
    repo.metadata("gamma", OLD);
    const run = repo.number("gamma");
    assert.equal(run.status, 1);
    assert.match(run.output, /gamma was retired with № 003/);
  });

  test("removing a prototype needs --retire; its number is never given out again", () => {
    const repo = setup();
    repo.remove("app/prototypes/beta");
    repo.commit();
    fails(repo.check("--base", "main"), /beta has a number but no prototype folder \(removed: npm run number -- --retire beta/);
    assert.equal(repo.number("--retire", "beta").status, 0);
    repo.metadata("gamma", OLD);
    assert.match(repo.number("gamma").output, /gamma: № 003/);
    repo.commit();
    passes(repo.check("--base", "main"));
  });

  test("renaming keeps the number", () => {
    const repo = setup();
    fs.renameSync(path.join(repo.dir, "app/prototypes/beta"), path.join(repo.dir, "app/prototypes/beta-two"));
    assert.match(repo.number("--rename", "beta", "beta-two").output, /beta → beta-two: keeps № 002/);
    repo.metadata("beta-two", NEW);
    repo.commit();
    passes(repo.check("--base", "main"));
  });

  for (const [name, register, pattern] of [
    ["a changed number", { next: 3, entries: { alpha: 1, beta: 5 }, retired: {} }, /beta changed from № 002 to № 005|"next" is 3/],
    ["swapped numbers", { next: 3, entries: { alpha: 2, beta: 1 }, retired: {} }, /alpha changed from № 001 to № 002/],
    ["a number given to two prototypes", { next: 3, entries: { alpha: 1, beta: 1 }, retired: {} }, /№ 001 is given to both alpha and beta/],
    ["a lower next", { next: 2, entries: { alpha: 1 }, retired: { beta: 2 } }, /"next" must be higher than every number|"next" went down/],
    ["a retired number given out again", null, /№ 003 was retired and can't be given out again/],
    // A hand edit: alpha's № 001 handed to a new slug, alpha renumbered.
    ["a renumbered prototype whose old number went to a new one", { next: 4, entries: { gamma: 1, beta: 2, alpha: 3 }, retired: {} }, /alpha changed from № 001 to № 003/],
    ["a retired number moved to another slug", { next: 5, entries: { alpha: 1, beta: 2, gamma: 4 }, retired: { zeta: 3 } }, /gamma was retired with № 003; a retired entry stays as it is/],
    ["a number deleted from the file", { next: 3, entries: { alpha: 1, beta: 2 }, retired: {} }, /№ 003 \(gamma\) was removed/],
    ["an unknown key", { next: 3, entries: { alpha: 1, beta: 2 }, retired: {}, extra: 1 }, /unknown key "extra"/],
    ["invalid JSON", "{ next: 3", /not valid JSON/],
  ]) {
    test(`${name} fails`, () => {
      const repo = setup();
      if (["a retired number given out again", "a number deleted from the file", "a retired number moved to another slug"].includes(name)) {
        // main already retired gamma's № 003
        repo.git("checkout", "-q", "main");
        repo.register({ next: 4, entries: { alpha: 1, beta: 2 }, retired: { gamma: 3 } });
        repo.commit();
        repo.git("checkout", "-q", "-B", "feature");
        if (name === "a retired number given out again") {
          repo.metadata("gamma", OLD);
          repo.register({ next: 4, entries: { alpha: 1, beta: 2, gamma: 3 }, retired: {} });
        } else {
          if (name === "a retired number moved to another slug") repo.metadata("gamma", OLD);
          repo.register(register);
        }
      } else {
        if (name === "a renumbered prototype whose old number went to a new one") repo.metadata("gamma", OLD);
        repo.register(register);
      }
      repo.commit();
      fails(repo.check("--base", "main"), pattern);
    });
  }

  test("a missing register fails", () => {
    const repo = setup();
    repo.remove("lib/entry-numbers.json");
    repo.commit();
    fails(repo.check("--base", "main"), /lib.entry-numbers\.json is missing/);
  });

  test("two branches taking the same number conflict in Git", () => {
    const repo = setup();
    repo.metadata("gamma", OLD);
    assert.equal(repo.number("gamma").status, 0);
    repo.commit();
    repo.git("checkout", "-q", "main");
    repo.git("checkout", "-q", "-b", "other");
    repo.metadata("delta", OLD);
    assert.equal(repo.number("delta").status, 0);
    repo.commit();
    repo.git("checkout", "-q", "main");
    repo.git("merge", "-q", "--no-ff", "-m", "first", "feature");
    const merge = spawnSync("git", ["merge", "--no-ff", "-m", "second", "other"], { cwd: repo.dir, env, encoding: "utf8" });
    assert.notEqual(merge.status, 0, "the second merge must stop on a conflict");
    assert.match(merge.stdout + merge.stderr, /CONFLICT.*entry-numbers\.json/);
  });
});
