// Regression tests for the second security review of the gate (C-15), on real
// production builds:
//   1. a production build stays gated whatever NODE_ENV it is started (or
//      built) with;
//   2. without TRAIL_ORIGIN only requests to this computer are served, and no
//      security decision uses Host or X-Forwarded-* headers;
//   3. private responses can't be kept by shared caches; public files can;
//   4. a new password hash ends every earlier session;
//   5. every state-changing request must come from TRAIL_ORIGIN exactly
//      (D-21), checked by the proxy and again by the handlers;
// and `next dev` answers only requests addressed to this computer.
//
//   npm run test:access
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { after, describe, test } from "node:test";
import { hashPassword, newSecret } from "../lib/access/core.mjs";
import { PUBLIC_FILES_NAME } from "../lib/access/public-files.mjs";
import { cleanFixtures, Fixture, markersIn } from "./lib/fixture.mjs";

const GROUP = "access-hardening";
cleanFixtures(GROUP);
after(() => cleanFixtures(GROUP));

const NEXT = createRequire(import.meta.url).resolve("next/dist/bin/next");
const PRIVATE = ["PRIVONE", "PRIVTWO"];
const leaked = (text) => PRIVATE.filter((tag) => markersIn(text)[tag]);

function setup(name) {
  const app = new Fixture(GROUP, name);
  app.prototype("pub-one", true);
  app.prototype("priv-one", false);
  app.prototype("priv-two", false);
  app.api("priv-one");
  app.writeApi("writes");
  // No handler check: only the proxy stands in front of it.
  app.write("app/api/unguarded/route.ts", `export async function POST() { return Response.json({ changed: true }); }`);
  for (const slug of ["pub-one", "priv-one"]) app.thumbnails(slug);
  return app;
}

/** A request with any Host header (Node's fetch won't send a custom one). */
function raw(base, url, headers = {}, { method = "GET", body } = {}) {
  return new Promise((resolve, reject) => {
    const request = http.request(`${base}${url}`, { method, headers }, (res) => {
      let text = "";
      res.setEncoding("latin1");
      res.on("data", (chunk) => (text += chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    request.on("error", reject);
    request.end(body);
  });
}

const form = (password, next = "/") => new URLSearchParams({ password, next }).toString();
const FORM = { "content-type": "application/x-www-form-urlencoded" };
const WRITES = ["POST", "PUT", "PATCH", "DELETE"];
const READS = ["GET", "HEAD", "OPTIONS"];
const cookieOf = (server) => `${server.cookie.name}=${server.cookie.value}`;

/** A write to the fixture's API, with any headers; `origin: undefined` sends none. */
function write(server, method, headers, { signedIn = true, path: url = "/api/writes" } = {}) {
  const all = { "content-type": "application/json", ...(signedIn ? { cookie: cookieOf(server) } : {}), ...headers };
  for (const [name, value] of Object.entries(all)) if (value === undefined) delete all[name];
  return raw(server.url, url, all, { method, body: method === "DELETE" ? undefined : "{}" });
}

/** A refused write: 403 with the code, never stored, and nothing changed. */
function assertRefused(res, code, label) {
  assert.equal(res.status, 403, label);
  assert.match(res.headers["cache-control"] ?? "", /no-store/, label);
  assert.equal(JSON.parse(res.text).error.code, code, label);
  assert.doesNotMatch(res.text, /changed/, label);
}

/** A built file only signed-in visitors may load. */
function privateChunk(app) {
  const dir = path.join(app.dist, "static");
  const file = fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath, e.name))
    .find((f) => /MARK_PRIVONE_LAZY/.test(fs.readFileSync(f, "latin1")));
  return `/_next/${path.relative(app.dist, file).replaceAll("\\", "/")}`;
}

/** Everything a signed-out visitor might try for private content. */
async function assertSignedOutProtected(get, chunk, label) {
  for (const url of ["/", "/prototypes/priv-one", "/prototypes/priv-two"]) {
    for (const headers of [{}, { rsc: "1" }]) {
      const res = await get(url, headers);
      assert.equal(res.status, 307, `${label} ${url} ${JSON.stringify(headers)}`);
      assert.match(res.headers.get("location"), /\/login/, `${label} ${url}`);
      assert.deepEqual(leaked(res.text), [], `${label} ${url}`);
    }
  }
  for (const [url, status] of [["/api/priv-one", 401], ["/thumbnails/priv-one-dark.webp", 401], [chunk, 401]]) {
    const res = await get(url);
    assert.equal(res.status, status, `${label} ${url}`);
    assert.deepEqual(leaked(res.text), [], `${label} ${url}`);
  }
}

describe("access hardening", { concurrency: true }, () => {
  test("production builds", async (t) => {
    const app = setup("gated");
    await app.build();
    const chunk = privateChunk(app);
    const publicFile = JSON.parse(fs.readFileSync(path.join(app.dist, PUBLIC_FILES_NAME), "utf8")).files.find((f) => f.endsWith(".js"));

    await t.test("1. the same build stays gated when started with NODE_ENV=development, test or production", async () => {
      for (const NODE_ENV of ["development", "test", "production"]) {
        await app.serve(
          async (get) => {
            await assertSignedOutProtected(get, chunk, `NODE_ENV=${NODE_ENV}`);
            assert.equal((await get("/p/pub-one")).status, 200, `NODE_ENV=${NODE_ENV}: public pages still work`);
            const signedIn = await get("/prototypes/priv-one", {}, { signedIn: true });
            assert.equal(signedIn.status, 200, `NODE_ENV=${NODE_ENV}: signed in works`);
          },
          { env: { NODE_ENV } },
        );
        // And with no secrets at all, every request is refused.
        await app.serve(
          async (get) => {
            for (const url of ["/", "/prototypes/priv-one", "/thumbnails/priv-one-dark.webp", "/api/priv-one", chunk]) {
              const res = await get(url, {}, { signedIn: true });
              assert.equal(res.status, 503, `NODE_ENV=${NODE_ENV} without secrets: ${url}`);
              assert.deepEqual(leaked(res.text), []);
            }
          },
          { env: { NODE_ENV, TRAIL_SESSION_SECRET: "", TRAIL_PASSWORD_HASH: "" } },
        );
      }
    });

    await t.test("2. without TRAIL_ORIGIN, requests to other addresses are refused, whatever the headers say", async () => {
      await app.serve(async (get, server) => {
        const forged = [
          { host: "trail.example.test" },
          { host: "trail.example.test", "x-forwarded-host": "127.0.0.1", "x-forwarded-proto": "https", "x-forwarded-for": "127.0.0.1" },
          { host: "192.168.1.20:3000" },
          { host: "localhost.evil.test" },
        ];
        for (const headers of forged) {
          for (const url of ["/", "/login", "/prototypes/priv-one", "/p/pub-one", "/thumbnails/pub-one-dark.webp", "/api/priv-one"]) {
            const res = await raw(server.url, url, { ...headers, cookie: `${server.cookie.name}=${server.cookie.value}` });
            assert.equal(res.status, 503, `${JSON.stringify(headers)} ${url}`);
            assert.deepEqual(leaked(res.text), []);
          }
          const post = await raw(server.url, "/api/auth/login", { ...headers, ...FORM, origin: `http://${headers.host}` }, { method: "POST", body: form(server.password) });
          assert.equal(post.status, 503, `sign-in with ${JSON.stringify(headers)}`);
          assert.equal(post.headers["set-cookie"], undefined);
        }

        // Locally, forwarded headers no longer move the origin check, the
        // redirect or the cookie's Secure flag.
        const port = new URL(server.url).port;
        const local = { host: `127.0.0.1:${port}` };
        const xfh = await raw(server.url, "/api/auth/login", { ...local, ...FORM, origin: "http://evil.test", "x-forwarded-host": "evil.test" }, { method: "POST", body: form(server.password) });
        assert.equal(xfh.status, 403, "X-Forwarded-Host can't vouch for another origin");
        // Next makes a same-origin Location relative, and rewrites a loopback
        // one to "localhost" when X-Forwarded-Proto disagrees: either way it
        // stays on this computer and never names the forged host.
        for (const headers of [{}, { "x-forwarded-host": "evil.test" }, { "x-forwarded-host": "evil.test", "x-forwarded-proto": "https" }]) {
          const page = await raw(server.url, "/prototypes/priv-one", { ...local, ...headers });
          const target = new URL(page.headers.location, server.url);
          assert.ok(["127.0.0.1", "localhost"].includes(target.hostname), `${JSON.stringify(headers)} -> ${page.headers.location}`);
          assert.equal(target.pathname + target.search, "/login?next=%2Fprototypes%2Fpriv-one");
        }
        // Signing in changes state, so even this computer needs TRAIL_ORIGIN
        // (D-21): the loopback Host and a matching Origin are not enough.
        for (const route of ["/api/auth/login", "/api/auth/logout"]) {
          const res = await raw(server.url, route, { host: `127.0.0.1:${port}`, ...FORM, origin: `http://127.0.0.1:${port}`, "sec-fetch-site": "same-origin" }, { method: "POST", body: form(server.password) });
          assertRefused(res, "origin_not_configured", route);
          assert.equal(res.headers["set-cookie"], undefined);
        }
        for (const host of [`localhost:${port}`, `[::1]:${port}`]) {
          const login = await raw(server.url, "/login", { host });
          assert.equal(login.status, 200, host);
          assert.doesNotMatch(login.text, /action="\/api\/auth\/login"/, "no sign-in form without TRAIL_ORIGIN");
          assert.match(login.text, /Trail is closed because sign-in isn(&#x27;|')t set up on this server/);
        }
      }, { env: { TRAIL_ORIGIN: "" } });
    });

    await t.test("2. an invalid TRAIL_ORIGIN closes Trail; a LAN origin works over http without Secure", async () => {
      for (const TRAIL_ORIGIN of ["http://trail.example.test", "https://trail.example.test/path", "trail.example.test", "http://8.8.8.8:3000"]) {
        await app.serve(
          async (get) => {
            for (const url of ["/", "/login", "/p/pub-one"]) assert.equal((await get(url)).status, 503, `${TRAIL_ORIGIN} ${url}`);
          },
          { env: { TRAIL_ORIGIN } },
        );
      }
      const LAN = "http://192.168.50.10:3000";
      await app.serve(
        async (get, server) => {
          const post = (origin) => raw(server.url, "/api/auth/login", { ...FORM, host: "192.168.50.10:3000", origin }, { method: "POST", body: form(server.password) });
          assert.equal((await post(server.url)).status, 403, "only the configured origin");
          const ok = await post(LAN);
          assert.equal(ok.status, 303);
          assert.doesNotMatch(ok.headers["set-cookie"].join(";"), /Secure/i);
          const page = await raw(server.url, "/prototypes/priv-one", { host: "evil.test" });
          assert.equal(page.headers.location, `${LAN}/login?next=%2Fprototypes%2Fpriv-one`);
        },
        { env: { TRAIL_ORIGIN: LAN } },
      );
    });

    await t.test("5. state-changing requests must come from TRAIL_ORIGIN exactly (D-21)", async () => {
      // TRAIL_ORIGIN is this server's loopback address (startGatedServer's default).
      await app.serve(async (get, server) => {
        const port = Number(new URL(server.url).port);
        for (const method of WRITES) {
          const ok = await write(server, method, { origin: server.url, "sec-fetch-site": "same-origin" });
          assert.equal(ok.status, 200, `${method} from TRAIL_ORIGIN, signed in`);
          assert.deepEqual(JSON.parse(ok.text), { method, changed: true });
          assert.equal((await write(server, method, { origin: server.url }, { signedIn: false })).status, 401, `${method} signed out`);
          const refused = {
            missing: undefined,
            null: "null",
            external: "https://evil.example",
            "another loopback name": `http://localhost:${port}`,
            "another port": `http://127.0.0.1:${port + 1}`,
            "https instead of http": `https://127.0.0.1:${port}`,
            "a trailing slash": `${server.url}/`,
          };
          for (const signedIn of [true, false]) {
            for (const [label, origin] of Object.entries(refused)) {
              assertRefused(await write(server, method, { origin }, { signedIn }), "cross_origin", `${method} ${label}, signed in: ${signedIn}`);
            }
          }
          assertRefused(await write(server, method, { origin: server.url, "sec-fetch-site": "cross-site" }), "cross_origin", `${method} cross-site fetch`);
        }
        for (const method of READS) {
          const res = await raw(server.url, "/api/writes", { cookie: cookieOf(server) }, { method });
          assert.equal(res.status, 200, `${method} without an Origin`);
          assert.equal((await raw(server.url, "/api/writes", { origin: "https://evil.example" }, { method })).status, 401, `${method} signed out`);
        }
        // The proxy alone refuses a write whose handler forgot its check.
        assertRefused(await write(server, "POST", { origin: "https://evil.example" }, { path: "/api/unguarded" }), "cross_origin", "unguarded route");
        // Sign-in and sign-out follow the same rule: no Origin, no change.
        for (const route of ["/api/auth/login", "/api/auth/logout"]) {
          for (const origin of [undefined, "null", "https://evil.example", `http://localhost:${port}`]) {
            const headers = { ...FORM, cookie: cookieOf(server), ...(origin === undefined ? {} : { origin }) };
            const res = await raw(server.url, route, headers, { method: "POST", body: form(server.password) });
            assertRefused(res, "cross_origin", `${route} ${origin}`);
            assert.equal(res.headers["set-cookie"], undefined, `${route} ${origin}`);
          }
        }
        // Locally, X-Forwarded-Proto doesn't make the cookie Secure.
        const ok = await raw(server.url, "/api/auth/login", { ...FORM, origin: server.url, "x-forwarded-proto": "https" }, { method: "POST", body: form(server.password) });
        assert.equal(ok.status, 303);
        assert.equal(ok.headers.location, "/");
        assert.doesNotMatch(ok.headers["set-cookie"].join(";"), /Secure/i, "plain http locally, whatever X-Forwarded-Proto claims");
      });

      // Hosted: sibling subdomains and look-alikes are other origins, and no
      // forged Host or X-Forwarded-* header makes them Trail's.
      const ORIGIN = "https://trail.example.test";
      await app.serve(
        async (get, server) => {
          for (const method of WRITES) {
            assert.equal((await write(server, method, { origin: ORIGIN })).status, 200, `${method} from TRAIL_ORIGIN`);
            for (const origin of [
              "https://app.example.test",
              "https://x.trail.example.test",
              "https://example.test",
              "https://trail.example.test.evil.test",
              "https://eviltrail.example.test",
              "http://trail.example.test",
              "https://trail.example.test:8443",
            ]) {
              assertRefused(await write(server, method, { origin }), "cross_origin", `${method} ${origin}`);
              const forged = { origin, host: new URL(origin).host, "x-forwarded-host": new URL(origin).host, "x-forwarded-proto": new URL(origin).protocol.slice(0, -1), referer: `${ORIGIN}/` };
              assertRefused(await write(server, method, forged), "cross_origin", `${method} ${origin} with forged headers`);
            }
            assertRefused(await write(server, method, { origin: undefined, host: "trail.example.test", referer: `${ORIGIN}/` }), "cross_origin", `${method}: Host and Referer don't stand in`);
          }
        },
        { env: { TRAIL_ORIGIN: ORIGIN } },
      );

      // Without TRAIL_ORIGIN, writes are refused even from this computer; reads work.
      await app.serve(
        async (get, server) => {
          const port = new URL(server.url).port;
          for (const method of WRITES) {
            for (const host of [`127.0.0.1:${port}`, `localhost:${port}`]) {
              assertRefused(await write(server, method, { host, origin: `http://${host}`, "sec-fetch-site": "same-origin" }), "origin_not_configured", `${method} ${host}`);
            }
          }
          const read = await raw(server.url, "/api/writes", { cookie: cookieOf(server) });
          assert.equal(read.status, 200);
        },
        { env: { TRAIL_ORIGIN: "" } },
      );
    });

    await t.test("3. signed-in private responses are never stored by shared caches; public files keep their caching", async () => {
      await app.serve(async (get) => {
        const privateNoStore = (res, label) => {
          const value = res.headers.get("cache-control") ?? "";
          assert.match(value, /\bprivate\b/, `${label}: ${value}`);
          assert.match(value, /\bno-store\b/, `${label}: ${value}`);
        };
        const requests = [
          ["gallery", "/", {}, {}],
          ["page", "/prototypes/priv-one", {}, {}],
          ["page HEAD", "/prototypes/priv-one", {}, { method: "HEAD" }],
          ["router data", "/prototypes/priv-one?_rsc=abc", { rsc: "1" }, {}],
          ["prefetch", "/prototypes/priv-one?_rsc=abc", { rsc: "1", "next-router-prefetch": "1" }, {}],
          ["public page signed in", "/p/pub-one", {}, {}],
          ["API GET", "/api/priv-one", {}, {}],
          ["API HEAD", "/api/priv-one", {}, { method: "HEAD" }],
        ];
        for (const [label, url, headers, options] of requests) {
          const res = await get(url, headers, { signedIn: true, ...options });
          assert.ok(res.status < 400, `${label}: ${res.status}`);
          privateNoStore(res, label);
        }
        const api = await get("/api/priv-one", {}, { signedIn: true });
        assert.match(api.headers.get("vary") ?? "", /\bcookie\b/i, "API responses vary by cookie");
        assert.match((await get("/api/priv-one")).headers.get("cache-control") ?? "", /\bno-store\b/, "API refusal");

        assert.match((await get(chunk, {}, { signedIn: true })).headers.get("cache-control"), /^private,/);
        assert.match((await get("/thumbnails/priv-one-dark.webp", {}, { signedIn: true })).headers.get("cache-control"), /^private,/);
        for (const signedIn of [false, true]) {
          const res = await get(publicFile, {}, { signedIn });
          assert.equal(res.status, 200);
          assert.equal(res.headers.get("cache-control"), "public, max-age=31536000, immutable", `public built file, signed in: ${signedIn}`);
        }
        assert.equal((await get("/thumbnails/pub-one-dark.webp")).headers.get("cache-control"), "public, max-age=300");
      });
    });

    await t.test("4. a new password hash ends every earlier session; the procedure is: new hash and secret, restart", async () => {
      const secret = newSecret();
      const first = "first-password-for-the-test";
      const second = "second-password-for-the-test";
      const signIn = async (get, server, password) => {
        const res = await get("/api/auth/login", { ...FORM, origin: server.url }, { method: "POST", body: form(password) });
        const cookie = res.headers.get("set-cookie");
        return { location: res.headers.get("location"), cookie: cookie ? cookie.split(";")[0] : null };
      };
      const withCookie = (get, cookie, url) => get(url, { cookie });

      let session;
      const hashOne = await hashPassword(first);
      await app.serve(
        async (get, server) => {
          ({ cookie: session } = await signIn(get, server, first));
          assert.ok(session);
          assert.equal((await withCookie(get, session, "/prototypes/priv-one")).status, 200);
          for (const part of [secret, hashOne, ...hashOne.split(":").slice(4)]) assert.ok(!session.includes(part), "the cookie holds no secret");
        },
        { env: { TRAIL_SESSION_SECRET: secret, TRAIL_PASSWORD_HASH: hashOne } },
      );

      const hashTwo = await hashPassword(second);
      await app.serve(
        async (get, server) => {
          for (const url of ["/prototypes/priv-one", "/api/priv-one", "/thumbnails/priv-one-dark.webp", chunk]) {
            const res = await withCookie(get, session, url);
            assert.ok([307, 401].includes(res.status), `old session, ${url}: ${res.status}`);
            assert.deepEqual(leaked(res.text), []);
          }
          assert.match((await signIn(get, server, first)).location, /error=invalid/, "the old password is refused");
          const fresh = await signIn(get, server, second);
          assert.equal((await withCookie(get, fresh.cookie, "/prototypes/priv-one")).status, 200);
          session = fresh.cookie;
        },
        { env: { TRAIL_SESSION_SECRET: secret, TRAIL_PASSWORD_HASH: hashTwo } },
      );

      // The same password hashed again (new salt) also ends sessions, and so
      // does a new secret on its own.
      for (const env of [
        { TRAIL_SESSION_SECRET: secret, TRAIL_PASSWORD_HASH: await hashPassword(second) },
        { TRAIL_SESSION_SECRET: newSecret(), TRAIL_PASSWORD_HASH: hashTwo },
      ]) {
        await app.serve(async (get) => {
          assert.equal((await withCookie(get, session, "/prototypes/priv-one")).status, 307);
        }, { env });
      }
    });
  });

  test("without proxy.ts: the server checks hold under NODE_ENV=development, for other addresses, after rotation, and API responses stay private", async () => {
    const app = setup("no-proxy");
    fs.rmSync(path.join(app.dir, "proxy.ts"));
    await app.build();
    // The handlers check writes themselves (D-21), sign-in included.
    await app.serve(async (get, server) => {
      for (const method of WRITES) {
        assert.equal((await write(server, method, { origin: server.url })).status, 200, `${method} from TRAIL_ORIGIN`);
        assert.equal((await write(server, method, { origin: server.url }, { signedIn: false })).status, 401, `${method} signed out`);
        for (const origin of [undefined, "null", "https://evil.example", `${server.url}/`]) {
          assertRefused(await write(server, method, { origin }), "cross_origin", `${method} ${origin}, handler only`);
        }
      }
      for (const route of ["/api/auth/login", "/api/auth/logout"]) {
        for (const origin of [undefined, "https://evil.example"]) {
          const res = await raw(server.url, route, { ...FORM, ...(origin === undefined ? {} : { origin }) }, { method: "POST", body: form(server.password) });
          assertRefused(res, "cross_origin", `${route} ${origin}, handler only`);
        }
      }
      // Control: with no proxy and no handler check, nothing stops a write.
      // This is what the proxy test above shows it refuses.
      assert.equal((await write(server, "POST", { origin: "https://evil.example" }, { path: "/api/unguarded" })).status, 200);
    });
    await app.serve(
      async (get, server) => {
        for (const method of WRITES) {
          assertRefused(await write(server, method, { origin: server.url }), "origin_not_configured", `${method}, handler only`);
        }
      },
      { env: { TRAIL_ORIGIN: "" } },
    );
    await app.serve(
      async (get) => {
        for (const url of ["/", "/prototypes/priv-one"]) {
          const res = await get(url);
          assert.notEqual(res.status, 200, url);
          assert.deepEqual(leaked(res.text), [], url);
        }
        assert.equal((await get("/api/priv-one")).status, 401);
        assert.equal((await get("/thumbnails/priv-one-dark.webp")).status, 404);
        const api = await get("/api/priv-one", {}, { signedIn: true });
        assert.equal(api.status, 200);
        assert.match(api.headers.get("cache-control") ?? "", /private.*no-store|no-store.*private/, "from next.config.ts, without the proxy");
      },
      { env: { NODE_ENV: "development" } },
    );
    await app.serve(async (get, server) => {
      const cookie = `${server.cookie.name}=${server.cookie.value}`;
      for (const url of ["/prototypes/priv-one", "/api/priv-one", "/thumbnails/priv-one-dark.webp"]) {
        const res = await raw(server.url, url, { host: "trail.example.test", "x-forwarded-host": "127.0.0.1", cookie });
        assert.notEqual(res.status, 200, `signed in, other address: ${url}`);
        assert.deepEqual(leaked(res.text), [], url);
      }
    }, { env: { TRAIL_ORIGIN: "" } });
    const secret = newSecret();
    let cookie;
    await app.serve(async (get, server) => (cookie = `${server.cookie.name}=${server.cookie.value}`), {
      env: { TRAIL_SESSION_SECRET: secret, TRAIL_PASSWORD_HASH: await hashPassword("one-password-here") },
    });
    await app.serve(
      async (get) => {
        for (const url of ["/prototypes/priv-one", "/api/priv-one", "/thumbnails/priv-one-dark.webp"]) {
          const res = await get(url, { cookie });
          assert.notEqual(res.status, 200, `old session after rotation: ${url}`);
          assert.deepEqual(leaked(res.text), [], url);
        }
      },
      { env: { TRAIL_SESSION_SECRET: secret, TRAIL_PASSWORD_HASH: await hashPassword("another-password") } },
    );
  });

  test("next build refuses NODE_ENV=development; built under NODE_ENV=test, the build is still gated", async () => {
    const app = setup("built-as-test");
    assert.equal((await app.generate()).status, 0);
    const refused = await app.nextBuild({ NODE_ENV: "development" });
    assert.notEqual(refused.status, 0, "Next refuses to build with NODE_ENV=development");
    assert.match(refused.output, /NODE_ENV.*development/);
    await app.build({ env: { NODE_ENV: "test" } });
    const chunk = privateChunk(app);
    for (const NODE_ENV of ["test", "development"]) {
      await app.serve((get) => assertSignedOutProtected(get, chunk, `built with test, started with ${NODE_ENV}`), { env: { NODE_ENV } });
    }
  });

  test("next.config.ts refuses experimental.allowDevelopmentBuild, which would build without the gate", async () => {
    const app = new Fixture(GROUP, "development-build");
    const config = path.join(app.dir, "next.config.ts");
    // Plant the option inside next.config.ts's own `experimental` object if it has one: a second
    // `experimental` key earlier in the object would be overridden by it, and the test would prove nothing.
    const original = fs.readFileSync(config, "utf8");
    const planted = original.includes("experimental: {")
      ? original.replace("experimental: {", "experimental: { allowDevelopmentBuild: true,")
      : original.replace("const nextConfig: NextConfig = {", "const nextConfig: NextConfig = {\n  experimental: { allowDevelopmentBuild: true },");
    assert.notEqual(planted, original, "the test planted allowDevelopmentBuild in next.config.ts");
    fs.writeFileSync(config, planted);
    const result = await app.nextBuild({ NODE_ENV: "development" });
    assert.notEqual(result.status, 0);
    assert.match(result.output, /allowDevelopmentBuild would build Trail without its access gate/);
  });

  test("next dev answers only requests addressed to this computer", async () => {
    const app = setup("dev");
    assert.equal((await app.generate()).status, 0);
    const port = await new Promise((resolve) => {
      const probe = net.createServer().listen(0, () => {
        const { port } = probe.address();
        probe.close(() => resolve(port));
      });
    });
    const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_ENV;
    const server = spawn(process.execPath, [NEXT, "dev", "-H", "127.0.0.1", "-p", String(port)], { cwd: app.dir, env, stdio: "ignore" });
    const exited = new Promise((resolve) => server.on("close", resolve));
    const base = `http://127.0.0.1:${port}`;
    try {
      let ready = false;
      for (const deadline = Date.now() + 120_000; !ready && Date.now() < deadline; ) {
        try {
          ready = (await raw(base, "/", { host: `localhost:${port}` })).status === 200;
        } catch {
          await new Promise((r) => setTimeout(r, 500));
        }
      }
      assert.ok(ready, "next dev answered on localhost");
      for (const host of ["192.168.1.20:3000", "trail.example.test", "evil.test", "localhost.evil.test"]) {
        for (const url of ["/", "/prototypes/priv-one", "/api/priv-one", "/thumbnails/priv-one-dark.webp"]) {
          const res = await raw(base, url, { host });
          assert.equal(res.status, 403, `${host} ${url}`);
          assert.deepEqual(leaked(res.text), [], `${host} ${url}`);
        }
      }
      assert.equal((await raw(base, "/prototypes/priv-one", { host: `127.0.0.1:${port}` })).status, 200, "ungated on this computer (D-06)");
    } finally {
      server.kill();
      await exited;
    }
  });
});
