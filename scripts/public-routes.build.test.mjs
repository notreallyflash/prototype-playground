// Proves the public route design on real production builds. Each fixture is a
// copy of this app whose prototypes carry unique markers in their code, data,
// lazy part, CSS, image, server text and title. Then the built files and the
// served responses are searched for them.
//
//   npm run test:routes
//
// Private code is still downloadable by anyone who has a file's name, until
// the asset gate exists. What is proven here is that nothing public names or
// loads it.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { after, describe, test } from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const NEXT = createRequire(import.meta.url).resolve("next/dist/bin/next");
// Inside the repository so fixtures find node_modules by walking up.
const FIXTURES = path.join(ROOT, ".route-fixtures");
const clean = () => fs.rmSync(FIXTURES, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
clean();
after(clean);

const KINDS = ["CODE", "DATA", "LAZY", "CSS", "IMAGE"]; // these end up in browser files
const MARKER = /MARK_([A-Z0-9]+)_([A-Z]+)/g;
const tagOf = (slug) => slug.replaceAll("-", "").toUpperCase();
/** e.g. { PUBONE: Set { "CODE", "DATA" } } */
function markersIn(text, found = {}) {
  for (const [, tag, kind] of text.matchAll(MARKER)) (found[tag] ??= new Set()).add(kind);
  return found;
}

class Fixture {
  constructor(name) {
    this.dir = path.join(FIXTURES, name);
    this.dist = path.join(this.dir, ".next");
    const skip = [path.join(ROOT, "app", "prototypes"), path.join(ROOT, "app", "p")];
    for (const entry of ["app", "components", "lib", "scripts", "package.json", "tsconfig.json", "next.config.ts"]) {
      fs.cpSync(path.join(ROOT, entry), path.join(this.dir, entry), {
        recursive: true,
        filter: (source) => !skip.includes(source),
      });
    }
  }
  write(file, content) {
    const full = path.join(this.dir, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  metadata(slug, isPublic) {
    const mark = `MARK_${tagOf(slug)}`;
    const data = { title: `${mark}_TITLE`, description: `${mark}_DESCRIPTION`, tags: ["x"], createdAt: "2026-01-01", updatedAt: "2026-01-01T00:00:00.000Z", hidden: false, public: isPublic };
    this.write(`app/prototypes/${slug}/metadata.json`, JSON.stringify(data));
  }
  prototype(slug, isPublic) {
    const mark = `MARK_${tagOf(slug)}`;
    const put = (file, content) => this.write(`app/prototypes/${slug}/${file}`, content);
    this.metadata(slug, isPublic);
    put("data.ts", `export const DATA = { note: "${mark}_DATA" };`);
    put("style.module.css", `.box { --marker: "${mark}_CSS"; }`);
    put("pic.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><!-- ${mark}_IMAGE --></svg>`);
    put("lazy.tsx", `"use client";\nexport default function Lazy() { return <p>${mark}_LAZY</p>; }`);
    put("client.tsx", `"use client";
import { lazy, Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { DATA } from "./data";
import pic from "./pic.svg";
import styles from "./style.module.css";
const Lazy = lazy(() => import("./lazy"));
export function Client() {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.box}>
      <img src={pic.src} alt="" />
      <Button onClick={() => setOpen(true)}>${mark}_CODE {DATA.note}</Button>
      {open && <Suspense><Lazy /></Suspense>}
    </div>
  );
}`);
    put("prototype.tsx", `import type { PrototypeProps } from "@/lib/prototype-props";
import { Client } from "./client";
export default function Prototype({ header }: PrototypeProps) { return <>{header}<main><p>${mark}_SERVER</p><Client /></main></>; }`);
    put("page.tsx", `import Prototype from "./prototype";\nexport default function Page() { return <Prototype header="internal" />; }`);
  }
  run(...args) {
    return new Promise((resolve) => {
      const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
      delete env.NODE_TEST_CONTEXT;
      const child = spawn(process.execPath, args, { cwd: this.dir, env });
      let output = "";
      child.stdout.on("data", (chunk) => (output += chunk));
      child.stderr.on("data", (chunk) => (output += chunk));
      child.on("close", (status) => resolve({ status, output }));
    });
  }
  generate() {
    return this.run("scripts/generate-public-routes.mjs");
  }
  nextBuild() {
    return this.run(NEXT, "build");
  }
  /** What `npm run build` does. */
  async build() {
    for (const step of [await this.generate(), await this.nextBuild()]) assert.equal(step.status, 0, step.output);
  }
  files(dir = this.dist) {
    return fs.readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name))
      .filter((file) => !path.relative(this.dist, file).startsWith("cache"));
  }
  markersInBuild(dir) {
    const found = {};
    for (const file of this.files(dir)) markersIn(fs.readFileSync(file, "latin1"), found);
    return found;
  }
  async serve(visit) {
    const port = await new Promise((resolve) => {
      const probe = net.createServer().listen(0, () => {
        const { port } = probe.address();
        probe.close(() => resolve(port));
      });
    });
    const server = spawn(process.execPath, [NEXT, "start", "-p", String(port)], { cwd: this.dir, stdio: "ignore" });
    const exited = new Promise((resolve) => server.on("close", resolve));
    const get = async (url, headers = {}) => {
      const res = await fetch(`http://localhost:${port}${url}`, { headers, redirect: "manual" });
      return { status: res.status, text: await res.text() };
    };
    try {
      for (const deadline = Date.now() + 60_000; ; ) {
        try {
          await get("/");
          break;
        } catch (error) {
          if (Date.now() > deadline || server.exitCode !== null) throw error;
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }
      await visit(get);
    } finally {
      server.kill();
      await exited;
    }
  }
  /**
   * Markers in everything a page sends or can go on to load: its HTML and
   * router data, then every built file those name, and the files they name.
   */
  async reachable(get, url) {
    const found = {};
    const seen = new Set();
    const queue = [];
    const scan = (text) => {
      markersIn(text, found);
      for (const [file] of text.matchAll(/static\/(?:chunks|media|css)\/[\w.~/-]+\.\w+/g)) {
        if (!seen.has(file)) queue.push(file);
        seen.add(file);
      }
    };
    scan((await get(url)).text);
    scan((await get(url, { RSC: "1" })).text);
    while (queue.length > 0) {
      const file = path.join(this.dist, queue.pop());
      if (fs.existsSync(file)) scan(fs.readFileSync(file, "latin1"));
    }
    return found;
  }
}

const normalise = ({ status, text }, slug) => ({ status, text: text.replaceAll(slug, "SLUG") });

describe("production builds", { concurrency: true }, () => {
  test("two public and two private prototypes, then one removed and one made private", async (t) => {
    const app = new Fixture("main");
    app.prototype("pub-one", true);
    app.prototype("pub-two", true);
    app.prototype("priv-one", false);
    app.prototype("priv-two", false);
    await app.build();
    const entry = (slug) => path.join(app.dist, "server", "app", "p", slug, "page.js");

    await t.test("each public prototype has its own route entry point, private ones have none", () => {
      const routes = Object.keys(JSON.parse(fs.readFileSync(path.join(app.dist, "server", "app-paths-manifest.json"), "utf8")));
      assert.deepEqual(routes.filter((route) => route.startsWith("/p/")).sort(), ["/p/pub-one/page", "/p/pub-two/page"]);
      assert.ok(fs.existsSync(entry("pub-one")) && fs.existsSync(entry("pub-two")));
    });

    await t.test("each public route's client manifest names only its own prototype", () => {
      for (const slug of ["pub-one", "pub-two"]) {
        const manifest = fs.readFileSync(path.join(path.dirname(entry(slug)), "page_client-reference-manifest.js"), "utf8");
        const named = new Set([...manifest.matchAll(/app\/prototypes\/([\w-]+)/g)].map((match) => match[1]));
        assert.deepEqual([...named], [slug]);
      }
    });

    await app.serve(async (get) => {
      await t.test("public pages can reach all of their own code and no one else's", async () => {
        for (const slug of ["pub-one", "pub-two"]) {
          const found = await app.reachable(get, `/p/${slug}`);
          assert.deepEqual(Object.keys(found), [tagOf(slug)]);
          // The crawl really follows code, lazy parts, CSS and images.
          for (const kind of [...KINDS, "SERVER", "TITLE"]) assert.ok(found[tagOf(slug)].has(kind), `${slug} ${kind}`);
        }
      });

      await t.test("control: the same search does find private code where it belongs", async () => {
        const built = app.markersInBuild(path.join(app.dist, "static"));
        const found = await app.reachable(get, "/prototypes/priv-one");
        for (const kind of KINDS) {
          assert.ok(built.PRIVONE.has(kind) && built.PRIVTWO.has(kind), `built ${kind}`);
          assert.ok(found.PRIVONE.has(kind), `reached ${kind}`);
        }
      });

      await t.test("public pages work without Trail's header; the gallery lists everything", async () => {
        const page = await get("/p/pub-one");
        assert.equal(page.status, 200);
        assert.doesNotMatch(page.text, /internal/);
        const gallery = await get("/");
        for (const slug of ["pub-one", "pub-two", "priv-one", "priv-two"]) {
          assert.match(gallery.text, new RegExp(`/prototypes/${slug}`));
        }
      });

      await t.test("private and unknown slugs give the same 404", async () => {
        const unknown = await get("/p/no-such-one");
        assert.equal(unknown.status, 404);
        assert.deepEqual(markersIn(unknown.text), {});
        for (const headers of [{}, { RSC: "1" }]) {
          const expected = normalise(await get("/p/no-such-one", headers), "no-such-one");
          for (const slug of ["priv-one", "priv-two"]) {
            assert.deepEqual(normalise(await get(`/p/${slug}`, headers), slug), expected);
          }
        }
        for (const url of ["/p", "/p/PUB-ONE", "/p/[slug]", "/p/pub-one/priv-one", "/p/pub-one%2F..%2Fpriv-one"]) {
          const { status, text } = await get(url);
          assert.equal(status, 404, url);
          assert.deepEqual(markersIn(text), {}, url);
        }
      });

      await t.test("turning public off on a running server is a 404 at once, without the title", async () => {
        app.metadata("pub-one", false);
        const { status, text } = await get("/p/pub-one");
        app.metadata("pub-one", true);
        assert.equal(status, 404);
        assert.deepEqual(markersIn(text), {});
        assert.equal((await get("/p/pub-one")).status, 200);
      });
    });

    fs.rmSync(path.join(app.dir, "app", "prototypes", "pub-two"), { recursive: true });
    app.metadata("pub-one", false);
    app.prototype("pub-three", true);
    await app.build();

    await t.test("after the rebuild both old routes are gone, and so is the removed prototype's code", async () => {
      assert.ok(!fs.existsSync(entry("pub-one")) && !fs.existsSync(entry("pub-two")) && fs.existsSync(entry("pub-three")));
      assert.deepEqual(Object.keys(app.markersInBuild()).sort(), ["PRIVONE", "PRIVTWO", "PUBONE", "PUBTHREE"]);
      await app.serve(async (get) => {
        assert.equal((await get("/p/pub-one")).status, 404);
        assert.equal((await get("/p/pub-two")).status, 404);
        assert.equal((await get("/prototypes/pub-two")).status, 404);
        assert.deepEqual(Object.keys(await app.reachable(get, "/p/pub-three")), ["PUBTHREE"]);
      });
    });
  });

  test("a plain `next build` fails on out-of-date routes and on invalid metadata", async () => {
    const app = new Fixture("guard");
    app.prototype("pub-one", true);
    const buildFails = async (pattern) => {
      const { status, output } = await app.nextBuild();
      assert.notEqual(status, 0, output);
      assert.match(output, pattern);
      assert.equal(fs.existsSync(path.join(app.dist, "BUILD_ID")), false, "no usable build is left behind");
    };
    await buildFails(/app\/p\/pub-one: missing or out of date/);
    assert.equal((await app.generate()).status, 0);
    app.metadata("pub-one", false);
    await buildFails(/app\/p\/pub-one: stale/);
    app.write("app/prototypes/pub-one/metadata.json", "{");
    await buildFails(/pub-one\/metadata\.json: not valid JSON/);
  });
});
