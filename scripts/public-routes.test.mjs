// The rules for generated public routes, in throwaway folders.
//
//   npm run test:routes
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { GENERATED_MARKER } from "../lib/public-routes.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "trail-routes-"));
after(() => fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5 }));

let count = 0;

class App {
  dir = path.join(TMP, `app-${count++}`);
  constructor() {
    for (const entry of ["scripts/generate-public-routes.mjs", "scripts/lib", "lib"]) {
      fs.cpSync(path.join(ROOT, entry), path.join(this.dir, entry), { recursive: true });
    }
  }
  write(file, content) {
    const full = path.join(this.dir, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  prototype(slug, isPublic, extra = {}) {
    const data = { title: slug, description: "", tags: [], createdAt: "2026-01-01", updatedAt: "2026-01-01T00:00:00.000Z", hidden: false, public: isPublic, ...extra };
    this.write(`app/prototypes/${slug}/metadata.json`, JSON.stringify(data));
    this.write(`app/prototypes/${slug}/prototype.tsx`, "export default function P() { return null; }");
  }
  remove(file) {
    fs.rmSync(path.join(this.dir, file), { recursive: true });
  }
  run(...args) {
    const run = spawnSync(process.execPath, ["scripts/generate-public-routes.mjs", ...args], { cwd: this.dir, encoding: "utf8" });
    return { status: run.status, output: run.stdout + run.stderr };
  }
  /** Every file in app/p with its content and modification time. */
  routes() {
    const dir = path.join(this.dir, "app", "p");
    if (!fs.existsSync(dir)) return {};
    return Object.fromEntries(
      fs.readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.join(entry.parentPath, entry.name))
        .sort()
        .map((file) => [
          path.relative(dir, file).replaceAll("\\", "/"),
          { text: fs.readFileSync(file, "utf8"), mtime: fs.statSync(file).mtimeMs },
        ]),
    );
  }
}

const ok = ({ status, output }) => assert.equal(status, 0, output);
function fails({ status, output }, pattern) {
  assert.equal(status, 1, output);
  assert.match(output, pattern);
}
/** The generator refuses and leaves app/p exactly as it was. */
function refuses(app, pattern) {
  const before = app.routes();
  fails(app.run(), pattern);
  assert.deepEqual(app.routes(), before);
  fails(app.run("--check"), pattern);
}

describe("generating", () => {
  test("only public prototypes get a route, one file each", () => {
    const app = new App();
    app.prototype("alpha", true);
    app.prototype("beta", true);
    app.prototype("secret", false);
    ok(app.run());
    const routes = app.routes();
    assert.deepEqual(Object.keys(routes), ["alpha/page.tsx", "beta/page.tsx"]);
    for (const [slug, other] of [["alpha", "beta"], ["beta", "alpha"]]) {
      const { text } = routes[`${slug}/page.tsx`];
      assert.ok(text.startsWith(GENERATED_MARKER));
      assert.match(text, new RegExp(`from "@/app/prototypes/${slug}/prototype"`));
      assert.doesNotMatch(text, new RegExp(`${other}|secret`));
    }
    ok(app.run("--check"));
  });

  test("with nothing public, app/p does not exist", () => {
    const app = new App();
    app.prototype("secret", false);
    ok(app.run());
    assert.equal(fs.existsSync(path.join(app.dir, "app", "p")), false);
  });

  test("a hidden public prototype still gets its route", () => {
    const app = new App();
    app.prototype("alpha", true, { hidden: true });
    ok(app.run());
    assert.deepEqual(Object.keys(app.routes()), ["alpha/page.tsx"]);
  });

  test("repeating it rewrites nothing, and a fresh copy is identical", () => {
    const make = (order) => {
      const app = new App();
      for (const slug of order) app.prototype(slug, true);
      ok(app.run());
      return app;
    };
    const app = make(["alpha", "beta"]);
    const first = app.routes();
    ok(app.run());
    assert.deepEqual(app.routes(), first);
    const texts = (routes) => Object.entries(routes).map(([file, { text }]) => [file, text]);
    assert.deepEqual(texts(make(["beta", "alpha"]).routes()), texts(first));
  });
});

describe("stale routes", () => {
  for (const [name, change] of [
    ["deleted", (app) => app.remove("app/prototypes/alpha")],
    ["made private", (app) => app.prototype("alpha", false)],
  ]) {
    test(`a ${name} prototype loses its route; the others are untouched`, () => {
      const app = new App();
      app.prototype("alpha", true);
      app.prototype("beta", true);
      ok(app.run());
      const beta = app.routes()["beta/page.tsx"];
      change(app);
      fails(app.run("--check"), /app\/p\/alpha: stale/);
      ok(app.run());
      assert.deepEqual(app.routes(), { "beta/page.tsx": beta });
    });
  }

  test("--check reports missing and edited routes without fixing them", () => {
    const app = new App();
    app.prototype("alpha", true);
    fails(app.run("--check"), /app\/p\/alpha: missing or out of date/);
    assert.deepEqual(app.routes(), {});
    ok(app.run());
    const { text } = app.routes()["alpha/page.tsx"];
    app.write("app/p/alpha/page.tsx", text + "// edited\n");
    fails(app.run("--check"), /app\/p\/alpha: missing or out of date/);
    ok(app.run());
    assert.equal(app.routes()["alpha/page.tsx"].text, text);
  });

  test("Windows line endings don't count as a change", () => {
    const app = new App();
    app.prototype("alpha", true);
    ok(app.run());
    app.write("app/p/alpha/page.tsx", app.routes()["alpha/page.tsx"].text.replaceAll("\n", "\r\n"));
    ok(app.run("--check"));
  });
});

describe("refusing, with nothing changed", () => {
  /** alpha has a route that is now stale, so a run that went ahead would show. */
  const setup = () => {
    const app = new App();
    app.prototype("alpha", true);
    ok(app.run());
    app.prototype("alpha", false);
    app.prototype("beta", true);
    return app;
  };

  for (const file of ["app/p/[slug]/page.tsx", "app/p/alpha/notes.txt", "app/p/layout.tsx", "app/p/mine/page.tsx"]) {
    test(`hand-written ${file}`, () => {
      const app = setup();
      app.write(file, "mine");
      refuses(app, /app\/p\/.*not (a )?generated/);
    });
  }

  test("invalid metadata, JSON, slug or public flag", () => {
    for (const [pattern, change] of [
      [/unknown key "owner"/, (app) => app.prototype("bad", true, { owner: "me" })],
      [/"public" must be true or false/, (app) => app.prototype("bad", "true")],
      [/not valid JSON/, (app) => app.write("app/prototypes/bad/metadata.json", "{")],
      [/missing metadata\.json/, (app) => app.write("app/prototypes/bad/prototype.tsx", "")],
      [/must be kebab-case/, (app) => app.prototype("Bad_Slug", true)],
      [/must be kebab-case/, (app) => app.prototype('x"; evil()', true)],
    ]) {
      // A double quote can't be in a Windows file name.
      if (process.platform === "win32" && String(change).includes("evil")) continue;
      const app = setup();
      change(app);
      refuses(app, pattern);
    }
  });

  test("a prototype without prototype.tsx, public or private", () => {
    for (const isPublic of [true, false]) {
      const app = setup();
      app.prototype("bare", isPublic);
      app.remove("app/prototypes/bare/prototype.tsx");
      refuses(app, /app\/prototypes\/bare: missing prototype\.tsx/);
    }
  });
});
