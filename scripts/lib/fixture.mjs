// Real production builds of throwaway copies of this app ("fixtures"), with
// prototypes that carry unique markers in their code, data, lazy part, CSS,
// image, server text and title. Used by the public route and access gate
// tests. A marker where it shouldn't be is a leak.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { startGatedServer } from "./server.mjs";

export const ROOT = path.resolve(import.meta.dirname, "..", "..");
const NEXT = createRequire(import.meta.url).resolve("next/dist/bin/next");
// Inside the repository so fixtures find node_modules by walking up.
const FIXTURES = path.join(ROOT, ".route-fixtures");
/** Removes one test file's fixtures folder. */
export const cleanFixtures = (group) =>
  fs.rmSync(path.join(FIXTURES, group), { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });

export const KINDS = ["CODE", "DATA", "LAZY", "CSS", "IMAGE"]; // these end up in browser files
export const MARKER = /MARK_([A-Z0-9]+)_([A-Z]+)/g;
export const tagOf = (slug) => slug.replaceAll("-", "").toUpperCase();
/** e.g. { PUBONE: Set { "CODE", "DATA" } } */
export function markersIn(text, found = {}) {
  for (const [, tag, kind] of text.matchAll(MARKER)) (found[tag] ??= new Set()).add(kind);
  return found;
}

export class Fixture {
  /** @param {string} group one folder per test file, so they can run at once */
  constructor(group, name) {
    this.dir = path.join(FIXTURES, group, name);
    this.dist = path.join(this.dir, ".next");
    // The real prototypes are left out, and so is each one's own API
    // (app/api/<slug>/), which imports from its folder.
    const realSlugs = fs
      .readdirSync(path.join(ROOT, "app", "prototypes"), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
    const skip = [
      path.join(ROOT, "app", "prototypes"),
      path.join(ROOT, "app", "p"),
      ...realSlugs.map((slug) => path.join(ROOT, "app", "api", slug)),
    ];
    for (const entry of ["app", "components", "lib", "scripts", "package.json", "tsconfig.json", "next.config.ts", "proxy.ts"]) {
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
    // Its documentation, shown only at /how-it-works/<slug>, signed in.
    put("HOW_IT_WORKS.md", `# ${mark}_DOCTITLE\n\n## What It Does\n\n${mark}_DOC in **bold** and \`${mark}_DOCCODE\`.\n\n<script>window.${mark}_DOCSCRIPT = 1</script>\n`);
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
    // Like a real page: both check access themselves (lib/access/server.ts),
    // and the private header reads the title and entry number itself.
    put("page.tsx", `import type { Metadata } from "next";
import { PrototypeHeader } from "@/components/prototype-header";
import { requireAccess } from "@/lib/access/server";
import meta from "./metadata.json";
import Prototype from "./prototype";
export async function generateMetadata(): Promise<Metadata> { await requireAccess(); return { title: meta.title }; }
export default async function Page() { await requireAccess(); return <Prototype header={<PrototypeHeader slug="${slug}" />} />; }`);
  }
  /** The entry-number register, with the given numbers (D-19). */
  entryNumbers(entries) {
    const next = Math.max(0, ...Object.values(entries)) + 1;
    this.write("lib/entry-numbers.json", JSON.stringify({ next, entries, retired: {} }, null, 2));
  }
  /** A prototype's own protected API route, returning its data marker. */
  api(slug) {
    const mark = `MARK_${tagOf(slug)}`;
    this.write(`app/api/${slug}/route.ts`, `import { apiAccessDenied } from "@/lib/access/server";
export async function GET() {
  const denied = await apiAccessDenied();
  if (denied) return denied;
  return Response.json({ note: "${mark}_API" });
}`);
  }
  /**
   * An API route with every method: reads check the session, writes the
   * origin and then the session (D-21). Each answers with its method.
   */
  writeApi(slug) {
    const read = (m) => `export async function ${m}() {
  const denied = await apiAccessDenied();
  if (denied) return denied;
  return Response.json({ method: "${m}" });
}`;
    const write = (m) => `export async function ${m}(request: Request) {
  const denied = await apiWriteDenied(request);
  if (denied) return denied;
  return Response.json({ method: "${m}", changed: true });
}`;
    this.write(
      `app/api/${slug}/route.ts`,
      [`import { apiAccessDenied, apiWriteDenied } from "@/lib/access/server";`, ...["GET", "HEAD", "OPTIONS"].map(read), ...["POST", "PUT", "PATCH", "DELETE"].map(write)].join("\n"),
    );
  }
  /** Thumbnails with a marker inside, so a served one can be recognised. */
  thumbnails(slug) {
    for (const theme of ["light", "dark"]) this.write(`thumbnails/${slug}-${theme}.webp`, `RIFF MARK_${tagOf(slug)}_THUMB`);
  }
  run(...args) {
    return this.runWith({}, ...args);
  }
  /** Runs node with extra environment variables (e.g. NODE_ENV for a build). */
  runWith(extraEnv, ...args) {
    return new Promise((resolve) => {
      const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1", ...extraEnv };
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
  nextBuild(env = {}) {
    return this.runWith(env, NEXT, "build");
  }
  /** What `npm run build` does. `env` is added to the build's environment. */
  async build({ env } = {}) {
    for (const step of [await this.generate(), await this.nextBuild(env)]) assert.equal(step.status, 0, step.output);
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
  /**
   * Runs `next start` with the gate on and calls `visit(get, server)`.
   * `get(url, headers, { signedIn })` is signed out unless asked.
   */
  async serve(visit, { env } = {}) {
    const port = await new Promise((resolve) => {
      const probe = net.createServer().listen(0, () => {
        const { port } = probe.address();
        probe.close(() => resolve(port));
      });
    });
    const server = await startGatedServer({ root: this.dir, port, env });
    const exited = new Promise((resolve) => server.server.on("close", resolve));
    const cookie = `${server.cookie.name}=${server.cookie.value}`;
    const get = async (url, headers = {}, { signedIn = false, method = "GET", body } = {}) => {
      const res = await fetch(`${server.url}${url}`, {
        method,
        body,
        headers: { "accept-encoding": "identity", ...(signedIn ? { cookie } : {}), ...headers },
        redirect: "manual",
      });
      const text = method === "HEAD" ? "" : await res.text();
      return { status: res.status, text, headers: res.headers };
    };
    try {
      await visit(get, server);
    } finally {
      server.server.kill();
      await exited;
    }
  }
  /**
   * Markers in everything a page sends or can go on to load: its HTML and
   * router data, then every built file those name, and the files they name.
   */
  async reachable(get, url, options = {}) {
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
    scan((await get(url, {}, options)).text);
    scan((await get(url, { RSC: "1" }, options)).text);
    while (queue.length > 0) {
      const file = path.join(this.dist, queue.pop());
      if (fs.existsSync(file)) scan(fs.readFileSync(file, "latin1"));
    }
    return found;
  }
}

