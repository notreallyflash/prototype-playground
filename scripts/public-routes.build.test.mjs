// Proves the public route design on real production builds. Each fixture is a
// copy of this app whose prototypes carry unique markers in their code, data,
// lazy part, CSS, image, server text and title. Then the built files and the
// served responses are searched for them.
//
//   npm run test:routes
//
// Servers run with the access gate on (see access-gate.build.test.mjs, which
// tests the gate itself). What is proven here is that nothing public names or
// loads private code.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, describe, test } from "node:test";
import { cleanFixtures, Fixture, KINDS, markersIn, tagOf } from "./lib/fixture.mjs";

const GROUP = "public-routes";
cleanFixtures(GROUP);
after(() => cleanFixtures(GROUP));

const normalise = ({ status, text }, slug) => ({ status, text: text.replaceAll(slug, "SLUG") });

describe("production builds", { concurrency: true }, () => {
  test("two public and two private prototypes, then one removed and one made private", async (t) => {
    const app = new Fixture(GROUP, "main");
    app.prototype("pub-one", true);
    app.prototype("pub-two", true);
    app.prototype("priv-one", false);
    app.prototype("priv-two", false);
    // Unusual numbers, so a leak can't be a coincidence.
    const NUMBERS = { "pub-one": 7301, "pub-two": 7302, "priv-one": 7303, "priv-two": 7304 };
    app.entryNumbers(NUMBERS);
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
        const found = await app.reachable(get, "/prototypes/priv-one", { signedIn: true });
        for (const kind of KINDS) {
          assert.ok(built.PRIVONE.has(kind) && built.PRIVTWO.has(kind), `built ${kind}`);
          assert.ok(found.PRIVONE.has(kind), `reached ${kind}`);
        }
      });

      await t.test("public pages work without Trail's header; the gallery lists everything", async () => {
        const page = await get("/p/pub-one");
        assert.equal(page.status, 200);
        // The header's link back to the gallery, which the private page has.
        assert.doesNotMatch(page.text, /all experiments/);
        assert.match((await get("/prototypes/pub-one", {}, { signedIn: true })).text, /all experiments/);
        const gallery = await get("/", {}, { signedIn: true });
        for (const slug of ["pub-one", "pub-two", "priv-one", "priv-two"]) {
          assert.match(gallery.text, new RegExp(`/prototypes/${slug}`));
        }
      });

      await t.test("entry numbers: shown signed in, never in a public page, its router data or its title (D-19)", async () => {
        const leak = /730[1-4]|№|data-entry-number|Entry \d/;
        for (const slug of ["pub-one", "pub-two"]) {
          for (const headers of [{}, { RSC: "1" }, { RSC: "1", "Next-Router-Prefetch": "1" }]) {
            // Next 16 sends RSC requests without its _rsc cache-busting
            // parameter to the URL with it; follow that once, like the router.
            let res = await get(`/p/${slug}`, headers);
            if (res.status === 307) res = await get(res.headers.get("location"), headers);
            assert.equal(res.status, 200, `${slug} ${JSON.stringify(headers)}`);
            assert.doesNotMatch(res.text, leak, `${slug} ${JSON.stringify(headers)}`);
          }
          const title = /<title>([^<]*)<\/title>/.exec((await get(`/p/${slug}`)).text)?.[1] ?? "";
          assert.doesNotMatch(title, /\d{3}|№/);
        }
        for (const url of ["/p/priv-one", "/p/no-such-one"]) assert.doesNotMatch((await get(url)).text, leak, url);
        // Control: the same numbers are there for signed-in visitors.
        const gallery = await get("/", {}, { signedIn: true });
        for (const n of Object.values(NUMBERS)) assert.match(gallery.text, new RegExp(String(n)));
        const internal = await get("/prototypes/pub-one", {}, { signedIn: true });
        assert.match(internal.text, /data-entry-number/);
        assert.match(internal.text, /7301/);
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
        assert.equal((await get("/prototypes/pub-two", {}, { signedIn: true })).status, 404);
        assert.deepEqual(Object.keys(await app.reachable(get, "/p/pub-three")), ["PUBTHREE"]);
      });
    });
  });

  test("a plain `next build` fails on out-of-date routes and on invalid metadata", async () => {
    const app = new Fixture(GROUP, "guard");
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
    // Either Trail's check or Turbopack (which reads the file while bundling
  // server code) may report it first; both name the file.
  await buildFails(/pub-one\/metadata\.json(: not valid JSON|[\s\S]*invalid JSON)/);
  });
});
