import http from "node:http";
// The access gate on real production builds: signed-out visitors must get
// nothing private, by any path, header or cookie, and the server-side checks
// must hold even with proxy.ts removed. Turns the 2026-12-20 experiments
// (docs/ACCESS_ARCHITECTURE.md) into permanent tests.
//
//   npm run test:access
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, describe, test } from "node:test";
import { signSession } from "../lib/access/core.mjs";
import { PUBLIC_FILES_NAME } from "../lib/access/public-files.mjs";
import { cleanFixtures, Fixture, KINDS, markersIn } from "./lib/fixture.mjs";

const GROUP = "access-gate";
cleanFixtures(GROUP);
after(() => cleanFixtures(GROUP));

const PRIVATE = ["PRIVONE", "PRIVTWO"];
/** Private markers in a response's body and headers. */
const leaks = ({ text, headers }) => {
  const found = markersIn(text + JSON.stringify([...headers]));
  return PRIVATE.filter((tag) => found[tag]).map((tag) => `${tag}: ${[...found[tag]].join(",")}`);
};

function setup(name) {
  const app = new Fixture(GROUP, name);
  app.prototype("pub-one", true);
  app.prototype("priv-one", false);
  app.prototype("priv-two", false);
  app.api("priv-one");
  for (const slug of ["pub-one", "priv-one"]) app.thumbnails(slug);
  return app;
}

/** Every file in the build's static folder, as the URL it is served at. */
const staticUrls = (app) =>
  app
    .files(path.join(app.dist, "static"))
    .map((file) => `/_next/${path.relative(app.dist, file).replaceAll("\\", "/")}`);

describe("access gate", { concurrency: true }, () => {
  test("with the gate", async (t) => {
    const app = setup("gated");
    await app.build();
    const allowlist = JSON.parse(fs.readFileSync(path.join(app.dist, PUBLIC_FILES_NAME), "utf8"));
    const urls = staticUrls(app);
    const privateChunk = urls.find((url) => {
      const text = fs.readFileSync(path.join(app.dist, url.slice(7)), "latin1");
      return /MARK_PRIVONE_LAZY/.test(text);
    });

    await t.test("the build has no source maps, and the allowlist holds no private code", () => {
      assert.deepEqual(urls.filter((url) => url.endsWith(".map")), []);
      assert.deepEqual(allowlist.publicSlugs, ["pub-one"]);
      const found = {};
      for (const url of allowlist.files) markersIn(fs.readFileSync(path.join(app.dist, url.slice(7)), "latin1"), found);
      assert.deepEqual(Object.keys(found), ["PUBONE"]);
      for (const kind of KINDS) assert.ok(found.PUBONE.has(kind), `public ${kind} allowed`);
      assert.ok(privateChunk, "control: a private lazy chunk exists");
    });

    await app.serve(async (get, server) => {
      await t.test("signed out, every built file is refused unless allowlisted", async () => {
        const bad = [];
        await Promise.all(
          [...urls, ...urls.filter((url) => url.endsWith(".js")).map((url) => `${url}.map`)].map(async (url) => {
            const response = await get(url);
            const allowed = allowlist.files.includes(url);
            if (leaks(response).length > 0 || (allowed ? response.status !== 200 : response.status !== 401)) {
              bad.push(`${response.status} ${url} ${leaks(response)}`);
            }
          }),
        );
        assert.deepEqual(bad, []);
      });

      await t.test("signed out, private pages, data and titles never appear", async () => {
        const requests = [];
        for (const url of ["/", "/prototypes/priv-one", "/prototypes/priv-one/", "/prototypes/priv-one?_rsc=x", "/api/priv-one", "/nope"]) {
          for (const headers of [{}, { RSC: "1" }, { RSC: "1", "Next-Router-Prefetch": "1" }, { RSC: "1", "Next-Router-Segment-Prefetch": "/_tree" }]) {
            requests.push([url, headers, {}]);
          }
          for (const method of ["HEAD", "POST", "PUT", "OPTIONS"]) requests.push([url, {}, { method }]);
        }
        for (const [url, headers, options] of requests) {
          const response = await get(url, headers, options);
          assert.deepEqual(leaks(response), [], `${options.method ?? "GET"} ${url} ${JSON.stringify(headers)}`);
          // Writes without Trail's Origin are refused (403) before the session
          // is checked (D-21); Next's trailing-slash redirect (308) comes first.
          const allowed = ["POST", "PUT"].includes(options.method) ? [308, 403] : [307, 308, 401, 404];
          assert.ok(allowed.includes(response.status), `${options.method ?? "GET"} ${url}: ${response.status}`);
        }
        const page = await get("/prototypes/priv-one");
        assert.equal(page.status, 307);
        assert.equal(page.headers.get("location"), "/login?next=%2Fprototypes%2Fpriv-one");
        assert.equal((await get("/api/priv-one")).status, 401);
      });

      await t.test("signed out, path tricks and forged headers don't open anything", async () => {
        const targets = [privateChunk, "/prototypes/priv-one", "/thumbnails/priv-one-dark.webp", "/api/priv-one"];
        const variants = (target) => {
          const rest = target.slice(1);
          return [
            `//${rest}`, `/./${rest}`, `/login/../${rest}`, `/p/../${rest}`, `/p/pub-one/../../${rest}`, `/p/%2e%2e/${rest}`,
            `/p/..%2f${rest.replaceAll("/", "%2f")}`, `${target}/`, `${target}?x=1`, `${target}%00`, `${target}%20`, `${target};x`,
            target.toUpperCase(), target.replace("/_next/", "/_next%2f"), target.replace("/_next/", "/%5fnext/"), target.replaceAll("/", "\\"),
            `/_next/static/../../${rest}`,
          ];
        };
        const forged = [
          ...["middleware", "proxy", "src/middleware", "middleware:middleware:middleware:middleware:middleware"].map((x) => ({ "x-middleware-subrequest": x })),
          { "x-middleware-rewrite": "/login" }, { "x-middleware-next": "1" }, { "x-invoke-path": "/login" }, { "x-matched-path": "/login" },
          { "x-forwarded-host": "localhost" }, { "x-nextjs-data": "1" }, { "x-original-url": "/login" }, { "x-rewrite-url": "/login" },
        ];
        const now = Date.now() + 1e6;
        const sign = (secret, payload) => `${payload}.${crypto.createHmac("sha256", secret).update(`trail-session:${payload}`).digest("base64url")}`;
        const cookies = [
          "trail_session=", "trail_session=x", `trail_session=v2.${now}.${"A".repeat(43)}`, `trail_session=${sign("wrong-secret-wrong-secret-wrong-secret", `v1.${now}`)}`,
          `trail_session=${signSession("wrong-secret-wrong-secret-wrong-secret", "any-hash")}`,
          `trail_session=${server.cookie.value.replace(/.$/, (c) => (c === "A" ? "B" : "A"))}`,
          `trail_session=${server.cookie.value}; trail_session=x`.replace(/^trail_session=v2/, "other=v2"),
        ];
        const bad = [];
        for (const target of targets) {
          for (const url of variants(target)) {
            const response = await get(url).catch(() => null);
            if (response && leaks(response).length > 0) bad.push(`${url} ${leaks(response)}`);
          }
          for (const headers of [...forged, ...cookies.map((cookie) => ({ cookie }))]) {
            const response = await get(target, headers);
            if (leaks(response).length > 0 || response.status === 200) bad.push(`${target} ${JSON.stringify(headers)} ${response.status}`);
          }
        }
        assert.deepEqual(bad, []);
      });

      await t.test("thumbnails: public ones are open, private ones need a session; no image optimizer", async () => {
        const out = await get("/thumbnails/priv-one-dark.webp");
        assert.deepEqual([out.status, leaks(out)], [401, []]);
        const signedIn = await get("/thumbnails/priv-one-dark.webp", {}, { signedIn: true });
        assert.equal(signedIn.status, 200);
        assert.match(signedIn.text, /MARK_PRIVONE_THUMB/);
        assert.equal(signedIn.headers.get("cache-control"), "private, max-age=3600");
        const pub = await get("/thumbnails/pub-one-light.webp");
        assert.equal(pub.status, 200);
        assert.equal(pub.headers.get("cache-control"), "public, max-age=300");
        assert.equal((await get("/thumbnails/no-such-one-dark.webp", {}, { signedIn: true })).status, 404);
        for (const signed of [false, true]) {
          const image = await get(`/_next/image?url=${encodeURIComponent("/thumbnails/priv-one-dark.webp")}&w=640&q=75`, {}, { signedIn: signed });
          assert.deepEqual([image.status, leaks(image)], [404, []]);
        }
      });

      await t.test("public prototypes and the sign-in page work signed out", async () => {
        const page = await get("/p/pub-one");
        assert.equal(page.status, 200);
        assert.deepEqual(leaks(page), []);
        assert.deepEqual(Object.keys(await app.reachable(get, "/p/pub-one")), ["PUBONE"]);
        const login = await get("/login?next=/prototypes/priv-one");
        assert.equal(login.status, 200);
        assert.deepEqual(leaks(login), []);
        for (const slug of ["priv-one", "no-such-one"]) assert.equal((await get(`/p/${slug}`)).status, 404);
      });

      await t.test("review: signed out, every address is sent to sign-in alike, and says nothing", async () => {
        // Private, public or made up: the answer is the same, so it can't be used to learn which slugs exist.
        for (const slug of ["priv-one", "pub-one", "no-such-one"]) {
          for (const headers of [{}, { RSC: "1" }, { RSC: "1", "Next-Router-Prefetch": "1" }, { RSC: "1", "Next-Router-Segment-Prefetch": "/_tree" }]) {
            const response = await get(`/review/${slug}`, headers);
            assert.equal(response.status, 307, `${slug} ${JSON.stringify(headers)}`);
            assert.equal(response.headers.get("location"), `/login?next=%2Freview%2F${slug}`);
            assert.deepEqual(leaks(response), [], `${slug} ${JSON.stringify(headers)}`);
          }
          for (const method of ["HEAD", "POST", "PUT", "OPTIONS"]) {
            const response = await get(`/review/${slug}`, {}, { method });
            assert.ok([307, 401, 403].includes(response.status), `${method} ${slug}: ${response.status}`);
            assert.deepEqual(leaks(response), [], `${method} ${slug}`);
          }
        }
        // Signed in, a prototype without a test plan has no review page, like a slug that doesn't exist.
        for (const slug of ["priv-one", "no-such-one"]) assert.equal((await get(`/review/${slug}`, {}, { signedIn: true })).status, 404, slug);
      });

      await t.test("documentation: signed in only, for public prototypes too, and never in a built file", async () => {
        const doc = /MARK_[A-Z0-9]+_DOC/;
        // Signed out: every address is sent to sign-in alike, whether the slug is private, public or made up.
        for (const slug of ["priv-one", "pub-one", "no-such-one"]) {
          for (const headers of [{}, { RSC: "1" }, { RSC: "1", "Next-Router-Prefetch": "1" }]) {
            const response = await get(`/how-it-works/${slug}`, headers);
            assert.equal(response.status, 307, `${slug} ${JSON.stringify(headers)}`);
            assert.equal(response.headers.get("location"), `/login?next=%2Fhow-it-works%2F${slug}`);
            assert.doesNotMatch(response.text + JSON.stringify([...response.headers]), /MARK_/);
          }
          for (const method of ["HEAD", "POST", "PUT", "OPTIONS"]) {
            const response = await get(`/how-it-works/${slug}`, {}, { method });
            // A refusal of some kind, as for any private page: writes lack Trail's Origin (403), OPTIONS is 401.
            assert.ok([307, 401, 403].includes(response.status), `${method} ${slug}: ${response.status}`);
            assert.doesNotMatch(response.text, /MARK_/);
          }
        }
        // The public page links to no documentation and carries none of its text.
        const reachable = await app.reachable(get, "/p/pub-one");
        assert.ok(![...reachable.PUBONE].some((kind) => kind.startsWith("DOC")), [...reachable.PUBONE].join(","));
        assert.doesNotMatch((await get("/p/pub-one")).text, /how-it-works/);
        // The text is read from the folder on each request: no built file holds it.
        assert.deepEqual(app.files().filter((file) => doc.test(fs.readFileSync(file, "latin1"))), []);

        // Signed in: the document, as text. Its HTML is shown, not run.
        for (const [slug, tag] of [["priv-one", "PRIVONE"], ["pub-one", "PUBONE"]]) {
          const page = await get(`/how-it-works/${slug}`, {}, { signedIn: true });
          assert.equal(page.status, 200);
          assert.match(page.text, new RegExp(`<strong[^>]*>bold</strong>`));
          assert.match(page.text, new RegExp(`<code[^>]*>MARK_${tag}_DOCCODE</code>`));
          assert.match(page.text, new RegExp(`&lt;script&gt;window\\.MARK_${tag}_DOCSCRIPT`));
          assert.doesNotMatch(page.text, new RegExp(`<script>window\\.MARK_${tag}_DOCSCRIPT`));
          assert.match(page.headers.get("cache-control") ?? "", /private/);
          assert.doesNotMatch(page.headers.get("cache-control") ?? "", /public/);
          // Only its own prototype's document.
          const others = Object.keys(markersIn(page.text)).filter((found) => found !== tag);
          assert.deepEqual(others, [], slug);
        }
        // The prototype's own page links to it.
        assert.match((await get("/prototypes/priv-one", {}, { signedIn: true })).text, /href="\/how-it-works\/priv-one"/);
        // Signed in, a slug is a prototype's folder name or nothing: no path reaches another file.
        // (A bare ".." never arrives: the client resolves it to "/" before sending.)
        for (const slug of ["no-such-one", "..%2f..%2fpackage.json", "priv-one%2f..%2f..%2f..%2fpackage.json", "priv-one%2fHOW_IT_WORKS.md", "PRIV-ONE", "priv-one%00", "[slug]"]) {
          const response = await get(`/how-it-works/${slug}`, {}, { signedIn: true });
          assert.ok([400, 404].includes(response.status), `${slug}: ${response.status}`);
          assert.doesNotMatch(response.text, /MARK_|"dependencies"/, slug);
        }
      });

      await t.test("signed in: private pages and APIs work; private files are never publicly cacheable", async () => {
        const page = await get("/prototypes/priv-one", {}, { signedIn: true });
        assert.equal(page.status, 200);
        assert.match(page.text, /MARK_PRIVONE_TITLE/);
        const api = await get("/api/priv-one", {}, { signedIn: true });
        assert.deepEqual([api.status, JSON.parse(api.text)], [200, { note: "MARK_PRIVONE_API" }]);
        const chunk = await get(privateChunk, {}, { signedIn: true });
        assert.equal(chunk.status, 200);
        assert.equal(chunk.headers.get("cache-control"), "private, max-age=31536000, immutable");
        assert.equal((await get("/login", {}, { signedIn: true })).status, 307);
      });

      await t.test("sign-in: wrong password, right password, cross-site, unsafe next, throttling without lockout", async () => {
        const post = (password, { next = "/prototypes/priv-one", ip = "10.0.0.1", origin = server.url } = {}) =>
          get("/api/auth/login", { "content-type": "application/x-www-form-urlencoded", origin, "x-forwarded-for": ip }, {
            method: "POST",
            body: new URLSearchParams({ password, next }),
          });
        const wrong = await post("not-the-password");
        assert.equal(wrong.status, 303);
        assert.equal(wrong.headers.get("location"), "/login?error=invalid&next=%2Fprototypes%2Fpriv-one");
        assert.equal(wrong.headers.get("set-cookie"), null);

        const right = await post(server.password);
        assert.equal(right.headers.get("location"), "/prototypes/priv-one");
        const cookie = right.headers.get("set-cookie");
        assert.match(cookie, /^trail_session=v2\.\d{13}\.[\w-]{43};/);
        for (const part of [/HttpOnly/, /SameSite=lax/i, /Max-Age=604800/, /Path=\//]) assert.match(cookie, part);
        const session = cookie.split(";")[0];
        assert.equal((await get("/prototypes/priv-one", { cookie: session })).status, 200);

        assert.equal((await post(server.password, { origin: "https://evil.example" })).status, 403);
        const fetchSite = await get("/api/auth/login", { "content-type": "application/x-www-form-urlencoded", origin: server.url, "sec-fetch-site": "cross-site" }, { method: "POST", body: new URLSearchParams({ password: server.password }) });
        assert.equal(fetchSite.status, 403, "Sec-Fetch-Site: cross-site is refused even with a matching Origin");
        // D-21: no Origin, or the null origin, is never trusted, even locally.
        const noOrigin = await get("/api/auth/login", { "content-type": "application/x-www-form-urlencoded" }, { method: "POST", body: new URLSearchParams({ password: server.password }) });
        assert.equal(noOrigin.status, 403, "a sign-in without Origin");
        assert.equal(noOrigin.headers.get("set-cookie"), null);
        assert.equal((await post(server.password, { origin: "null" })).status, 403, "the null origin");
        for (const next of ["//evil.example", "/\\evil.example", "https://evil.example", "/login"]) {
          assert.equal((await post(server.password, { next, ip: "10.0.0.2" })).headers.get("location"), "/", next);
        }

        // No trusted proxy here, so forwarded addresses are ignored: rotating
        // them changes nothing, and nobody is locked out for long.
        const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        for (let i = 0; i < 12; i++) {
          assert.match((await post("wrong", { ip: `10.1.0.${i}` })).headers.get("location"), /error=invalid/);
          await pause(250);
        }
        assert.match((await post(server.password, { ip: "10.1.0.99" })).headers.get("location"), /^\/prototypes/, "no lockout after many failures");
        const burst = await Promise.all(Array.from({ length: 30 }, (_, i) => post("wrong", { ip: `10.2.0.${i}` })));
        const busy = burst.filter((r) => /error=busy/.test(r.headers.get("location")));
        assert.ok(busy.length > 0, "a burst is throttled");
        assert.ok(busy.every((r) => Number(r.headers.get("retry-after")) <= 2 && r.headers.get("set-cookie") === null));
        await pause(2500);
        assert.match((await post(server.password)).headers.get("location"), /^\/prototypes/, "seconds later, sign-in works");
      });

      await t.test("sign-out clears the cookie, only from Trail's own origin", async () => {
        for (const headers of [{}, { origin: "null" }, { origin: "https://evil.example" }]) {
          const refused = await get("/api/auth/logout", headers, { method: "POST", signedIn: true });
          assert.equal(refused.status, 403, JSON.stringify(headers));
          assert.equal(refused.headers.get("set-cookie"), null);
        }
        const out = await get("/api/auth/logout", { origin: server.url }, { method: "POST", signedIn: true });
        assert.equal(out.headers.get("location"), "/login");
        assert.match(out.headers.get("set-cookie"), /trail_session=;.*Max-Age=0/);
        // Tells every tab to forget unsaved input: readable by scripts, new each
        // time, and worth nothing to the gate. An expired session gets it too.
        const mark = (response) => response.headers.getSetCookie().find((c) => c.startsWith("trail_signed_out="));
        const again = await get("/api/auth/logout", { origin: server.url }, { method: "POST" });
        assert.match(mark(out), /^trail_signed_out=[0-9a-f-]{36};/);
        assert.doesNotMatch(mark(out), /HttpOnly/i);
        assert.notEqual(mark(out), mark(again));
        assert.equal((await get("/", { cookie: mark(out).split(";")[0] })).status, 307);
      });
    });

    await t.test("behind a trusted proxy: each client is limited by its own failures, and can't pose as another", async () => {
      await app.serve(
        async (get, server) => {
          const post = (password, forwardedFor) =>
            get("/api/auth/login", { "content-type": "application/x-www-form-urlencoded", origin: server.url, "x-forwarded-for": forwardedFor }, {
              method: "POST",
              body: new URLSearchParams({ password, next: "/" }),
            });
          const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
          for (let i = 0; i < 10; i++) {
            await post("wrong", "203.0.113.7");
            await pause(250);
          }
          for (const forwarded of ["203.0.113.7", "198.51.100.1, 203.0.113.7"]) {
            const limited = await post(server.password, forwarded);
            assert.match(limited.headers.get("location"), /error=rate/, forwarded);
            assert.equal(limited.headers.get("set-cookie"), null);
          }
          assert.equal((await post(server.password, "198.51.100.2")).headers.get("location"), "/", "another client signs in");
        },
        { env: { TRAIL_CLIENT_IP_HEADER: "x-forwarded-for" } },
      );
    });

    await t.test("hosted with TRAIL_ORIGIN: forged Host and X-Forwarded-* headers change nothing", async () => {
      const ORIGIN = "https://trail.example.test";
      await app.serve(
        async (get, server) => {
          // Node's fetch won't send a custom Host header, so this uses http directly.
          const raw = (path, headers, { method = "GET", body } = {}) =>
            new Promise((resolve, reject) => {
              const request = http.request(`${server.url}${path}`, { method, headers }, (res) => {
                res.resume();
                res.on("end", () => resolve(res));
              });
              request.on("error", reject);
              request.end(body);
            });
          const form = (password) => new URLSearchParams({ password, next: "/" }).toString();
          const post = (headers, password = server.password) =>
            raw("/api/auth/login", { "content-type": "application/x-www-form-urlencoded", ...headers }, { method: "POST", body: form(password) });

          const evil = { host: "evil.example.test", "x-forwarded-host": "evil.example.test", "x-forwarded-proto": "http" };
          const page = await raw("/prototypes/priv-one", evil);
          assert.equal(page.statusCode, 307);
          assert.equal(page.headers.location, `${ORIGIN}/login?next=%2Fprototypes%2Fpriv-one`, "the redirect ignores Host");

          for (const headers of [
            { ...evil, origin: "https://evil.example.test" },
            { origin: server.url },
            { host: "trail.example.test", origin: "https://trail.example.test.evil.test" },
            { host: "trail.example.test", origin: "https://app.example.test" },
            { host: "trail.example.test", origin: "https://example.test" },
            { host: "trail.example.test", origin: "null" },
            { host: "trail.example.test", referer: `${ORIGIN}/login` },
            {},
            { origin: ORIGIN, "sec-fetch-site": "cross-site" },
            { origin: ORIGIN, "sec-fetch-site": "same-site" },
          ]) {
            const response = await post(headers);
            assert.equal(response.statusCode, 403, JSON.stringify(headers));
            assert.equal(response.headers["set-cookie"], undefined);
          }

          // The request itself is plain http, and claims to be: the cookie is still Secure.
          const signedIn = await post({ origin: ORIGIN, "sec-fetch-site": "same-origin", "x-forwarded-proto": "http" });
          assert.equal(signedIn.statusCode, 303);
          assert.equal(signedIn.headers.location, "/");
          assert.match(signedIn.headers["set-cookie"].join(";"), /;\s*Secure/i);
        },
        { env: { TRAIL_ORIGIN: ORIGIN } },
      );
    });

    await t.test("an invalid TRAIL_ORIGIN closes Trail instead of falling back to the headers", async () => {
      await app.serve(
        async (get) => {
          for (const url of ["/", "/login", "/p/pub-one"]) assert.equal((await get(url)).status, 503, url);
        },
        { env: { TRAIL_ORIGIN: "http://trail.example.test" } },
      );
    });

    await t.test("missing secrets: everything is refused cleanly, with or without a cookie", async () => {
      await app.serve(
        async (get, server) => {
          for (const url of ["/", "/login", "/prototypes/priv-one", "/p/pub-one", "/api/priv-one", privateChunk, "/thumbnails/pub-one-dark.webp", allowlist.files[0]]) {
            for (const headers of [{}, { cookie: `trail_session=${server.cookie.value}` }]) {
              const response = await get(url, headers);
              assert.deepEqual([response.status, leaks(response)], [503, []], `${url} ${JSON.stringify(headers)}`);
            }
          }
        },
        { env: { TRAIL_SESSION_SECRET: "" } },
      );
    });
  });

  test("without proxy.ts, the server-side checks still protect pages, metadata, APIs and thumbnails", async () => {
    const app = setup("no-proxy");
    fs.rmSync(path.join(app.dir, "proxy.ts"));
    await app.build();
    await app.serve(async (get) => {
      for (const url of ["/", "/prototypes/priv-one", "/prototypes/priv-two", "/how-it-works/priv-one", "/how-it-works/pub-one", "/review/priv-one", "/review/pub-one"]) {
        for (const headers of [{}, { RSC: "1" }]) {
          const response = await get(url, headers);
          assert.deepEqual(leaks(response), [], `${url} ${JSON.stringify(headers)}`);
          assert.doesNotMatch(response.text, /MARK_[A-Z0-9]+_DOC/, url);
          assert.notEqual(response.status, 200, url);
        }
      }
      const api = await get("/api/priv-one");
      assert.deepEqual([api.status, leaks(api)], [401, []]);
      const thumbnail = await get("/thumbnails/priv-one-dark.webp");
      assert.deepEqual([thumbnail.status, leaks(thumbnail)], [404, []]);
      assert.equal((await get("/prototypes/priv-one", {}, { signedIn: true })).status, 200);
      assert.match((await get("/how-it-works/priv-one", {}, { signedIn: true })).text, /MARK_PRIVONE_DOC/);
    });
  });
});
