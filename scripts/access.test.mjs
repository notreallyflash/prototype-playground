// Unit tests for the access rules: sessions, passwords, configuration,
// redirects and rate limiting. No build needed.
//
//   npm run test:access
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  gateEnabled,
  hashPassword,
  readAccessConfig,
  safeNextPath,
  SESSION_MAX_AGE_SECONDS,
  signSession,
  verifyPassword,
  verifySession,
} from "../lib/access/core.mjs";
import { clientKey, SignInLimiter } from "../lib/access/rate-limit.mjs";

const SECRET = "s".repeat(32);

describe("sessions", () => {
  test("a fresh session verifies for seven days, then expires", () => {
    const now = 1_800_000_000_000;
    const value = signSession(SECRET, now);
    assert.deepEqual(verifySession(SECRET, value, now), { expiresAt: now + SESSION_MAX_AGE_SECONDS * 1000 });
    assert.ok(verifySession(SECRET, value, now + SESSION_MAX_AGE_SECONDS * 1000 - 1));
    assert.equal(verifySession(SECRET, value, now + SESSION_MAX_AGE_SECONDS * 1000), null);
  });

  test("tampered, foreign, far-future and malformed values are refused", () => {
    const now = 1_800_000_000_000;
    const value = signSession(SECRET, now);
    const [version, expires, signature] = value.split(".");
    assert.equal(verifySession("t".repeat(32), value, now), null);
    assert.equal(verifySession(SECRET, `${version}.${Number(expires) + 1}.${signature}`, now), null);
    assert.equal(verifySession(SECRET, signSession(SECRET, now + 30 * 86_400_000), now), null, "issued in the future");
    for (const bad of [undefined, "", "v1", `${value}x`, value.replace("v1", "v2"), "v1.1.2", "x".repeat(500)]) {
      assert.equal(verifySession(SECRET, bad, now), null, String(bad));
    }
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
    assert.equal(gateEnabled({ NODE_ENV: "production" }), true);
    assert.equal(gateEnabled({ NODE_ENV: "development" }), false);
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

  test("the global throttle refills in seconds; it never locks anyone out for long", () => {
    let now = 0;
    const limiter = new SignInLimiter({ limits, now: () => now });
    for (let i = 0; i < 3; i++) assert.equal(limiter.begin(null).allowed, true);
    assert.deepEqual(limiter.begin(null), { allowed: false, reason: "busy", retryAfterSeconds: 1 });
    now = 1000;
    assert.equal(limiter.begin(null).allowed, true, "one second later");
  });

  test("no global lockout: a thousand failures from other clients don't block a new one", () => {
    let now = 0;
    const limiter = new SignInLimiter({ now: () => now });
    for (let i = 0; i < 1000; i++) {
      now += 250;
      if (limiter.begin(`attacker-${i}`).allowed) limiter.fail(`attacker-${i}`);
    }
    now += 1000;
    assert.equal(limiter.begin("owner").allowed, true);
    assert.equal(limiter.begin(null).allowed, true);
  });

  test("an identified client is limited by its own failures, and success resets it", () => {
    let now = 0;
    const limiter = new SignInLimiter({ limits: { ...limits, global: { burst: 1e9, perSecond: 1e9 } }, now: () => now });
    limiter.fail("a");
    limiter.fail("a");
    assert.deepEqual(limiter.begin("a"), { allowed: false, reason: "client", retryAfterSeconds: 1 });
    assert.equal(limiter.begin("b").allowed, true, "other clients are unaffected");
    now = 1000;
    assert.equal(limiter.begin("a").allowed, true, "the window ends");
    limiter.fail("c");
    limiter.succeed("c");
    limiter.fail("c");
    assert.equal(limiter.begin("c").allowed, true);
  });

  test("a full client table evicts no one; new clients fall back to the global throttle", () => {
    const limiter = new SignInLimiter({ limits: { ...limits, global: { burst: 1e9, perSecond: 1e9 } }, now: () => 0, maxClients: 5 });
    for (let i = 0; i < 5; i++) {
      limiter.fail(`k${i}`);
      limiter.fail(`k${i}`);
    }
    for (let i = 0; i < 100; i++) limiter.fail(`flood-${i}`);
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

  test("generated passwords are long, varied and easy to type", async () => {
    const { generatePassword } = await import("./hash-password.mjs");
    const seen = new Set(Array.from({ length: 50 }, generatePassword));
    assert.equal(seen.size, 50);
    for (const password of seen) assert.match(password, /^([a-hj-km-np-z2-9]{4}-){5}[a-hj-km-np-z2-9]{4}$/);
  });
});
