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
import { clientKey, MemoryRateLimiter } from "../lib/access/rate-limit.mjs";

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
  const limits = { perClient: { max: 3, windowMs: 1000 }, overall: { max: 5, windowMs: 1000 } };

  test("per client, then a fresh window", () => {
    let now = 0;
    const limiter = new MemoryRateLimiter({ limits, now: () => now });
    for (let i = 0; i < 3; i++) assert.equal(limiter.hit("a").allowed, true);
    assert.deepEqual(limiter.hit("a"), { allowed: false, retryAfterSeconds: 1 });
    now = 1000;
    assert.equal(limiter.hit("a").allowed, true);
  });

  test("all clients together, so a forged client key doesn't help", () => {
    const limiter = new MemoryRateLimiter({ limits, now: () => 0 });
    for (let i = 0; i < 5; i++) assert.equal(limiter.hit(`ip-${i}`).allowed, true);
    assert.equal(limiter.hit("ip-new").allowed, false);
  });

  test("success resets that client; memory stays bounded", () => {
    const limiter = new MemoryRateLimiter({ limits: { ...limits, overall: { max: 1e9, windowMs: 1000 } }, now: () => 0, maxKeys: 10 });
    for (let i = 0; i < 3; i++) limiter.hit("a");
    limiter.reset("a");
    assert.equal(limiter.hit("a").allowed, true);
    for (let i = 0; i < 100; i++) limiter.hit(`k${i}`);
    assert.ok(limiter.windows.size <= 10);
  });

  test("a flood of new client keys can't reset the overall limit", () => {
    const limiter = new MemoryRateLimiter({ now: () => 0, maxKeys: 100 });
    let allowed = 0;
    for (let i = 0; i < 50_000; i++) if (limiter.hit(`forged-${i}`).allowed) allowed++;
    assert.equal(allowed, 100);
  });

  test("the client key is the first forwarded address", () => {
    assert.equal(clientKey(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" })), "1.2.3.4");
    assert.equal(clientKey(new Headers()), "unknown");
  });
});
