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
  for (const entry of ["scripts/check-metadata.mjs", "scripts/lib", "lib/metadata.mjs", "lib/prototype-discovery.mjs", "lib/thumbnail-name.mjs"]) {
    fs.cpSync(path.join(ROOT, entry), path.join(repo.dir, entry), { recursive: true });
  }
  for (const slug of ["alpha", "beta"]) {
    repo.metadata(slug, OLD);
    repo.write(`app/prototypes/${slug}/data.ts`, "1");
  }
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
