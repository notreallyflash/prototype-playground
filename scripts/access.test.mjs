import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
// Unit tests for the access rules: sessions, passwords, configuration,
// redirects and rate limiting. No build needed.
//
//   npm run test:access
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  configuredOrigin,
  gateEnabled,
  hashPassword,
  isLoopbackHost,
  readAccessConfig,
  safeNextPath,
  SESSION_MAX_AGE_SECONDS,
  signSession,
  trustedOrigin,
  verifyPassword,
  verifySession,
  writeOriginProblem,
  writeRefusal,
} from "../lib/access/core.mjs";
import { clientKey, SignInLimiter } from "../lib/access/rate-limit.mjs";

const SECRET = "s".repeat(32);
// Any string works for signing; this one has the stored hash's shape.
const HASH = `scrypt:16384:8:1:${"a".repeat(22)}:${"b".repeat(43)}`;

describe("sessions", () => {
  test("a fresh session verifies for seven days, then expires", () => {
    const now = 1_800_000_000_000;
    const value = signSession(SECRET, HASH, now);
    assert.deepEqual(verifySession(SECRET, HASH, value, now), { expiresAt: now + SESSION_MAX_AGE_SECONDS * 1000 });
    assert.ok(verifySession(SECRET, HASH, value, now + SESSION_MAX_AGE_SECONDS * 1000 - 1));
    assert.equal(verifySession(SECRET, HASH, value, now + SESSION_MAX_AGE_SECONDS * 1000), null);
  });

  test("tampered, foreign, far-future and malformed values are refused", () => {
    const now = 1_800_000_000_000;
    const value = signSession(SECRET, HASH, now);
    const [version, expires, signature] = value.split(".");
    assert.equal(verifySession("t".repeat(32), HASH, value, now), null);
    assert.equal(verifySession(SECRET, HASH, `${version}.${Number(expires) + 1}.${signature}`, now), null);
    assert.equal(verifySession(SECRET, HASH, signSession(SECRET, HASH, now + 30 * 86_400_000), now), null, "issued in the future");
    for (const bad of [undefined, "", "v2", `${value}x`, value.replace("v2", "v1"), "v2.1.2", "x".repeat(500)]) {
      assert.equal(verifySession(SECRET, HASH, bad, now), null, String(bad));
    }
  });
});

describe("sessions end when the password changes", () => {
  test("a session made under one password hash is refused under another", async () => {
    const now = 1_800_000_000_000;
    const before = await hashPassword("first password here");
    const session = signSession(SECRET, before, now);
    assert.ok(verifySession(SECRET, before, session, now));
    assert.equal(verifySession(SECRET, await hashPassword("second password here"), session, now), null, "new password");
    assert.equal(verifySession(SECRET, await hashPassword("first password here"), session, now), null, "same password, new salt");
  });

  test("the cookie holds neither the hash nor the secret", async () => {
    const hash = await hashPassword("pw");
    const session = signSession(SECRET, hash);
    assert.match(session, /^v2\.\d{13}\.[\w-]{43}$/);
    for (const part of [SECRET, hash, ...hash.split(":").slice(4)]) assert.ok(!session.includes(part));
  });
});

describe("the gate and the trusted origin", () => {
  test("uncompiled, the gate is off only for NODE_ENV=development (fails closed otherwise)", () => {
    // In a build, Next replaces process.env.NODE_ENV with "production"; the
    // build tests check that. This is the fallback if it ever weren't.
    const saved = process.env.NODE_ENV;
    try {
      for (const [value, on] of [["production", true], ["test", true], ["", true], [undefined, true], ["development", false]]) {
        if (value === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = value;
        assert.equal(gateEnabled(), on, String(value));
      }
    } finally {
      if (saved === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = saved;
    }
  });

  test("loopback hosts are only this computer's names", () => {
    for (const host of ["127.0.0.1", "127.0.0.1:3000", "localhost", "localhost:3000", "[::1]:3000", "LOCALHOST:3000"]) assert.ok(isLoopbackHost(host), host);
    for (const host of [null, undefined, "", "192.168.1.5:3000", "localhost.evil.test", "127.0.0.1.evil.test", "evil.test", "user@localhost", "localhost/x", "localhost:3000 evil", "[::2]", "127.0.0.2"]) {
      assert.equal(isLoopbackHost(host), false, String(host));
    }
  });

  test("without TRAIL_ORIGIN only loopback requests get an origin; with it, Host is ignored", () => {
    const local = { origin: null };
    assert.equal(trustedOrigin(local, new Headers({ host: "127.0.0.1:3000" })), "http://127.0.0.1:3000");
    assert.equal(trustedOrigin(local, new Headers({ host: "trail.example.test", "x-forwarded-host": "localhost" })), null);
    assert.equal(trustedOrigin(local, new Headers()), null);
    const hosted = { origin: "https://trail.example.test" };
    assert.equal(trustedOrigin(hosted, new Headers({ host: "evil.test" })), "https://trail.example.test");
  });
});

describe("state-changing requests need TRAIL_ORIGIN exactly (D-21)", () => {
  const ORIGIN = "https://trail.example.test";
  const hosted = { origin: ORIGIN };
  const WRITES = ["POST", "PUT", "PATCH", "DELETE"];
  /** A plain header map, so values reach the rule exactly as written (fetch's Headers would trim them). */
  const raw = (values) => ({ get: (name) => values[name] ?? null });

  test("the configured origin may write, with or without a same-origin Sec-Fetch-Site", () => {
    for (const method of WRITES) {
      assert.equal(writeOriginProblem(hosted, method, raw({ origin: ORIGIN })), null, method);
      assert.equal(writeOriginProblem(hosted, method, raw({ origin: ORIGIN, "sec-fetch-site": "same-origin" })), null, method);
    }
  });

  test("missing, null, malformed and mismatched origins are refused for every write method", () => {
    const refused = {
      missing: undefined,
      "the null origin": "null",
      "an empty value": "",
      "an external site": "https://evil.example",
      "a sibling subdomain": "https://app.example.test",
      "a child subdomain": "https://x.trail.example.test",
      "the parent domain": "https://example.test",
      "a look-alike suffix": "https://trail.example.test.evil.test",
      "a look-alike prefix": "https://eviltrail.example.test",
      "another scheme": "http://trail.example.test",
      "another port": "https://trail.example.test:8443",
      "the default port written out": "https://trail.example.test:443",
      "a trailing slash": "https://trail.example.test/",
      "a path": "https://trail.example.test/login",
      "leading whitespace": " https://trail.example.test",
      "trailing whitespace": "https://trail.example.test ",
      "upper case": "https://TRAIL.example.test",
      "user info": "https://user@trail.example.test",
      "two origins": "https://trail.example.test, https://evil.example",
      "no scheme": "trail.example.test",
    };
    for (const method of WRITES) {
      for (const [label, origin] of Object.entries(refused)) {
        assert.equal(writeOriginProblem(hosted, method, raw(origin === undefined ? {} : { origin })), "cross_origin", `${method}: ${label}`);
      }
    }
  });

  test("a cross-site or same-site Sec-Fetch-Site is refused even with the right Origin", () => {
    for (const site of ["cross-site", "same-site", "none", ""]) {
      assert.equal(writeOriginProblem(hosted, "POST", raw({ origin: ORIGIN, "sec-fetch-site": site })), "cross_origin", site);
    }
  });

  test("Host, X-Forwarded-* and Referer never stand in for the Origin", () => {
    const forged = { host: "trail.example.test", "x-forwarded-host": "trail.example.test", "x-forwarded-proto": "https", referer: `${ORIGIN}/` };
    assert.equal(writeOriginProblem(hosted, "POST", raw(forged)), "cross_origin");
    const evil = { host: "evil.example", "x-forwarded-host": "evil.example", origin: "https://evil.example" };
    assert.equal(writeOriginProblem(hosted, "POST", raw(evil)), "cross_origin");
  });

  test("without TRAIL_ORIGIN every write is refused, even from this computer", () => {
    const local = { origin: null };
    for (const method of WRITES) {
      for (const headers of [{}, { host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }, { host: "localhost:3000", origin: "http://localhost:3000", "sec-fetch-site": "same-origin" }]) {
        assert.equal(writeOriginProblem(local, method, raw(headers)), "origin_not_configured", `${method} ${JSON.stringify(headers)}`);
      }
    }
  });

  test("GET, HEAD and OPTIONS are never refused; any other method is a write", () => {
    for (const config of [hosted, { origin: null }]) {
      for (const method of ["GET", "HEAD", "OPTIONS"]) {
        assert.equal(writeOriginProblem(config, method, raw({ origin: "https://evil.example", "sec-fetch-site": "cross-site" })), null, method);
      }
    }
    for (const method of ["PROPFIND", "get", "post"]) assert.equal(writeOriginProblem(hosted, method, raw({})), "cross_origin", method);
  });

  test("the configured origin is TRAIL_ORIGIN as validated: a trailing slash dropped, or null when unset or invalid", () => {
    assert.equal(configuredOrigin({ TRAIL_ORIGIN: "https://trail.example.test/" }), ORIGIN);
    assert.equal(configuredOrigin({ TRAIL_ORIGIN: "http://localhost:3000" }), "http://localhost:3000");
    for (const value of [undefined, "", "   ", "http://trail.example.test", "https://trail.example.test/path", "trail.example.test", "HTTPS://Trail.Example.Test"]) {
      assert.equal(configuredOrigin({ TRAIL_ORIGIN: value }), null, String(value));
    }
  });

  test("a refusal is a 403 with a code and a message, never stored, and names no header value", async () => {
    for (const code of ["cross_origin", "origin_not_configured"]) {
      const response = writeRefusal(code);
      assert.equal(response.status, 403);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const body = await response.json();
      assert.equal(body.error.code, code);
      assert.equal(typeof body.error.message, "string");
    }
    assert.match((await writeRefusal("origin_not_configured").json()).error.message, /TRAIL_ORIGIN/);
  });
});

describe("passwords and configuration", () => {
  test("hashes verify only the right password", async () => {
    const hash = await hashPassword("correct horse battery staple");
    assert.match(hash, /^scrypt:16384:8:1:[\w-]{22}:[\w-]{43}$/);
    assert.equal(await verifyPassword("correct horse battery staple", hash), true);
    assert.equal(await verifyPassword("correct horse battery stapl", hash), false);
    assert.equal(await verifyPassword(undefined, hash), false);
    assert.equal(await verifyPassword("x", "not-a-hash"), false);
    assert.notEqual(await hashPassword("same"), await hashPassword("same"), "salted");
  });

  test("configuration fails closed and never echoes secrets", async () => {
    const hash = await hashPassword("pw");
    assert.equal(readAccessConfig({ TRAIL_SESSION_SECRET: SECRET, TRAIL_PASSWORD_HASH: hash }).ok, true);
    for (const env of [{}, { TRAIL_SESSION_SECRET: "tiny-value-x", TRAIL_PASSWORD_HASH: hash }, { TRAIL_SESSION_SECRET: SECRET, TRAIL_PASSWORD_HASH: "hunter2-plain" }]) {
      const result = readAccessConfig(env);
      assert.equal(result.ok, false);
      assert.doesNotMatch(result.problems.join(" "), /tiny-value-x|hunter2-plain/);
    }
  });

  test("only same-site paths are followed after sign-in", () => {
    for (const ok of ["/", "/prototypes/motion-tuner", "/prototypes/x?y=1"]) assert.equal(safeNextPath(ok), ok);
    for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "evil", "", null, "/login?next=/", "/api/auth/login", "/a\nb"]) {
      assert.equal(safeNextPath(bad), "/", String(bad));
    }
  });
});

describe("rate limiting", () => {
  const limits = { global: { burst: 3, perSecond: 1 }, perClient: { maxFailures: 2, windowMs: 1000 } };
  const unthrottled = { ...limits, global: { burst: 1e9, perSecond: 1e9 } };

  test("the global throttle refills in seconds; it never locks anyone out for long", () => {
    let now = 0;
    const limiter = new SignInLimiter({ limits, now: () => now });
    for (let i = 0; i < 3; i++) assert.equal(limiter.begin(null).allowed, true);
    assert.deepEqual(limiter.begin(null), { allowed: false, reason: "busy", retryAfterSeconds: 1 });
    now = 1000;
    assert.equal(limiter.begin(null).allowed, true, "one second later");
  });

  test("no global lockout: a thousand attempts from other clients don't block a new one", () => {
    let now = 0;
    const limiter = new SignInLimiter({ now: () => now });
    for (let i = 0; i < 1000; i++) {
      now += 250;
      limiter.begin(`attacker-${i}`);
    }
    now += 1000;
    assert.equal(limiter.begin("owner").allowed, true);
    assert.equal(limiter.begin(null).allowed, true);
  });

  test("an identified client is limited by its own attempts, and success resets it", () => {
    let now = 0;
    const limiter = new SignInLimiter({ limits: unthrottled, now: () => now });
    limiter.begin("a");
    limiter.begin("a");
    assert.deepEqual(limiter.begin("a"), { allowed: false, reason: "client", retryAfterSeconds: 1 });
    assert.equal(limiter.begin("b").allowed, true, "other clients are unaffected");
    now = 1000;
    assert.equal(limiter.begin("a").allowed, true, "the window ends");
    limiter.begin("c");
    limiter.succeed("c");
    limiter.begin("c");
    assert.equal(limiter.begin("c").allowed, true);
  });

  test("parallel attempts can't overshoot a client's limit (counted before the slow password check)", () => {
    const limiter = new SignInLimiter({ limits: unthrottled, now: () => 0 });
    const allowed = Array.from({ length: 20 }, () => limiter.begin("a")).filter((r) => r.allowed);
    assert.equal(allowed.length, 2);
  });

  test("a client refused for its own limit doesn't use up the global throttle", () => {
    const limiter = new SignInLimiter({ limits: { ...limits, global: { burst: 3, perSecond: 0.001 } }, now: () => 0 });
    limiter.begin("a");
    limiter.begin("a");
    for (let i = 0; i < 10; i++) assert.equal(limiter.begin("a").reason, "client");
    assert.equal(limiter.begin("b").allowed, true);
  });

  test("a full client table evicts no one; new clients fall back to the global throttle", () => {
    const limiter = new SignInLimiter({ limits: unthrottled, now: () => 0, maxClients: 5 });
    for (let i = 0; i < 5; i++) {
      limiter.begin(`k${i}`);
      limiter.begin(`k${i}`);
    }
    for (let i = 0; i < 100; i++) limiter.begin(`flood-${i}`);
    assert.equal(limiter.clients.size, 5);
    assert.equal(limiter.begin("k0").allowed, false, "k0 is still limited");
  });

  test("client keys come only from a configured, trusted header", () => {
    const headers = new Headers({ "x-forwarded-for": "6.6.6.6, 1.2.3.4", "x-real-ip": "5.5.5.5" });
    assert.equal(clientKey(headers, {}), null, "not configured: forwarded headers are ignored");
    assert.equal(clientKey(headers, { TRAIL_CLIENT_IP_HEADER: "x-forwarded-for" }), "1.2.3.4", "the nearest proxy's entry");
    assert.equal(clientKey(headers, { TRAIL_CLIENT_IP_HEADER: "X-Real-IP" }), "5.5.5.5");
    assert.equal(clientKey(new Headers(), { TRAIL_CLIENT_IP_HEADER: "x-real-ip" }), null);
  });

  test("IPv6 clients count per /64, so rotating addresses within one network doesn't help", () => {
    const env = { TRAIL_CLIENT_IP_HEADER: "x-real-ip" };
    const key = (ip) => clientKey(new Headers({ "x-real-ip": ip }), env);
    assert.equal(key("2001:db8:1:2:aaaa::1"), key("2001:0db8:0001:0002:ffff:ffff:ffff:ffff"));
    assert.equal(key("[2001:db8:1:2::9]:443"), "2001:db8:1:2::/64");
    assert.notEqual(key("2001:db8:1:2::1"), key("2001:db8:1:3::1"), "another /64 is another client");
    assert.notEqual(key("::ffff:1.2.3.4"), key("::ffff:5.6.7.8"), "IPv4-mapped addresses stay separate");
    assert.equal(key("1.2.3.4"), "1.2.3.4");
  });
});

describe("generated passwords", () => {
  test("are long, varied, easy to type, and about 119 bits", async () => {
    const { generatePassword, PASSWORD_BITS } = await import("./hash-password.mjs");
    assert.ok(PASSWORD_BITS > 118);
    const seen = new Set(Array.from({ length: 50 }, generatePassword));
    assert.equal(seen.size, 50);
    for (const password of seen) assert.match(password, /^([a-hj-km-np-z2-9]{4}-){5}[a-hj-km-np-z2-9]{4}$/);
  });

  test("there is no way to choose your own", () => {
    for (const option of ["--choose", "hunter2"]) {
      const run = spawnSync(process.execPath, [fileURLToPath(new URL("./hash-password.mjs", import.meta.url)), option], { encoding: "utf8" });
      assert.equal(run.status, 1, option);
      assert.equal(run.stdout, "", "no hash is printed");
    }
  });
});

describe("TRAIL_ORIGIN", () => {
  const base = async () => ({ TRAIL_SESSION_SECRET: SECRET, TRAIL_PASSWORD_HASH: await hashPassword("x".repeat(20)) });

  test("is optional, and must be an https origin (http only for localhost or a private network)", async () => {
    const env = await base();
    assert.equal(readAccessConfig(env).origin, null);
    for (const [value, origin] of [
      ["https://trail.example.com", "https://trail.example.com"],
      ["https://trail.example.com/", "https://trail.example.com"],
      ["https://trail.example.com:8443", "https://trail.example.com:8443"],
      ["http://127.0.0.1:3000", "http://127.0.0.1:3000"],
      ["http://localhost:3000", "http://localhost:3000"],
      ["http://192.168.1.5:3000", "http://192.168.1.5:3000"],
      ["http://10.0.0.2:3000", "http://10.0.0.2:3000"],
      ["http://172.20.1.1", "http://172.20.1.1"],
    ]) {
      assert.equal(readAccessConfig({ ...env, TRAIL_ORIGIN: value }).origin, origin, value);
    }
    for (const value of ["http://trail.example.com", "http://8.8.8.8", "http://172.32.0.1", "http://192.169.0.1", "https://trail.example.com/app", "trail.example.com", "https://a.com?x=1", "javascript:alert(1)"]) {
      const config = readAccessConfig({ ...env, TRAIL_ORIGIN: value });
      assert.equal(config.ok, false, value);
      assert.ok(!config.problems.join().includes(value), "values are never echoed");
    }
  });
});
