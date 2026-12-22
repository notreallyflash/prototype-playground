// The access rules shared by the proxy, the app's server code and the Node
// scripts: configuration, password hashing and signed sessions. Plain JS with
// node:crypto only, so scripts can mint a session for browser checks without
// a second implementation. Types: core.d.mts.
//
// SSO replaces signSession/verifySession and the password functions. Nothing
// else reads the cookie.
import crypto from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(crypto.scrypt);

export const SESSION_COOKIE = "trail_session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
export const MIN_SECRET_LENGTH = 32;

// N = 2^14, r = 8 uses 16 MiB, inside Node's default scrypt memory limit.
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 32 };
// Colons, not "$": Next's .env loader expands "$name", which would corrupt it.
const HASH_FORMAT = /^scrypt:(\d+):(\d+):(\d+):([\w-]{16,}):([\w-]{40,})$/;

/**
 * Is the gate on? Decided when the code is built, not by the environment the
 * server is started with (C-15, finding 1 of the second review).
 *
 * Next replaces `process.env.NODE_ENV` in compiled code with a literal:
 * "production" in every `next build`, "development" in `next dev`
 * (next/dist/build/define-env.js). So a production build stays gated even if
 * it is started with NODE_ENV=development or test, which `next start` allows.
 * Written as "not development" so that code which somehow isn't compiled
 * fails closed for any other value. next.config.ts refuses
 * `experimental.allowDevelopmentBuild`, the one switch that would compile a
 * build as development.
 *
 * Keep this exact member expression: an alias such as `env.NODE_ENV` isn't
 * replaced, and would be read at runtime again.
 */
export function gateEnabled() {
  return process.env.NODE_ENV !== "development";
}

/**
 * Reads the two secrets. Never returns their values in `problems`, only what
 * is wrong, so the result is safe to log.
 *
 * @returns {{ ok: true, secret: string, passwordHash: string, origin: string | null } | { ok: false, problems: string[] }}
 */
export function readAccessConfig(env = process.env) {
  const problems = [];
  const secret = env.TRAIL_SESSION_SECRET ?? "";
  const passwordHash = env.TRAIL_PASSWORD_HASH ?? "";
  if (secret.length < MIN_SECRET_LENGTH) {
    problems.push(`TRAIL_SESSION_SECRET is missing or shorter than ${MIN_SECRET_LENGTH} characters`);
  }
  if (!HASH_FORMAT.test(passwordHash)) {
    problems.push("TRAIL_PASSWORD_HASH is missing or not a hash from `npm run password`");
  }
  const origin = readOrigin(env.TRAIL_ORIGIN);
  if (origin === undefined) {
    problems.push(
      "TRAIL_ORIGIN must be an origin, scheme and host only, such as https://<your domain> (http only for localhost or a private network address)",
    );
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, secret, passwordHash, origin };
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** The hostname in a Host header value, or null if it isn't one. */
function hostnameOf(host) {
  if (typeof host !== "string" || host === "" || /[\s/@?#\\]/.test(host)) return null;
  try {
    return new URL(`http://${host}`).hostname;
  } catch {
    return null;
  }
}

/** Is this Host header one that only this computer's browsers send? */
export function isLoopbackHost(host) {
  const name = hostnameOf(host);
  return name !== null && LOOPBACK.has(name);
}

/** 10/8, 172.16/12 and 192.168/16: addresses a trusted LAN uses. */
function isPrivateNetworkAddress(hostname) {
  const parts = hostname.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

/**
 * TRAIL_ORIGIN: the one address Trail is reached at. Every state-changing
 * request must come from it (D-21), so signing in needs it even on this
 * computer. Redirects and the cookie's Secure flag use it too, never the Host or X-Forwarded-* headers, which a client can forge
 * unless a proxy overwrites them. https, or http for localhost or a private
 * network address (`npm run start:lan`, on a trusted network).
 *
 * @returns {string | null | undefined} the origin, null when unset, undefined when invalid
 */
function readOrigin(value) {
  if (value === undefined || value.trim() === "") return null;
  try {
    const url = new URL(value.trim());
    if (url.origin !== value.trim().replace(/\/$/, "")) return undefined;
    if (url.protocol === "https:") return url.origin;
    if (url.protocol === "http:" && (LOOPBACK.has(url.hostname) || isPrivateNetworkAddress(url.hostname))) return url.origin;
  } catch {}
  return undefined;
}

/**
 * The origin to trust for a request, or null when Trail must refuse it.
 * - TRAIL_ORIGIN set: always that origin.
 * - Unset: only requests addressed to this computer (a loopback Host) are
 *   served, and their origin is that loopback address. Anything else is
 *   refused, so a hosted Trail without TRAIL_ORIGIN is closed rather than
 *   quietly trusting headers. (A forged loopback Host gains a client nothing:
 *   real browsers on other computers can't send one.)
 *
 * @param {{ origin: string | null }} config  a valid config
 * @param {Headers} headers
 */
export function trustedOrigin(config, headers) {
  if (config.origin !== null) return config.origin;
  const host = headers.get("host");
  return isLoopbackHost(host) ? `http://${host}` : null;
}

/**
 * TRAIL_ORIGIN as validated by readAccessConfig, without needing the
 * secrets: null when unset or invalid. For checks that must also work in
 * `next dev`, where there are no secrets (writes, D-21).
 *
 * @returns {string | null}
 */
export function configuredOrigin(env = process.env) {
  return readOrigin(env.TRAIL_ORIGIN) ?? null;
}

/** Methods that never change state; every other method does (D-21). */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Why a request may not change state, or null when it may (D-21). Every
 * method except GET, HEAD and OPTIONS must carry an Origin exactly equal to
 * TRAIL_ORIGIN (already normalised to scheme, host and port), compared as
 * text: missing, "null", malformed and mismatched origins are refused,
 * sibling subdomains included. A Sec-Fetch-Site that is present and not
 * same-origin is refused even when the Origin matches. Host, X-Forwarded-*
 * and Referer are never read: without TRAIL_ORIGIN, every write is refused.
 *
 * @param {{ origin: string | null }} config  `origin` from readAccessConfig or configuredOrigin
 * @param {string} method  the request's method, as received
 * @param {{ get(name: string): string | null }} headers
 * @returns {null | "origin_not_configured" | "cross_origin"}
 */
export function writeOriginProblem(config, method, headers) {
  if (SAFE_METHODS.has(method)) return null;
  if (config.origin === null) return "origin_not_configured";
  const site = headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return "cross_origin";
  return headers.get("origin") === config.origin ? null : "cross_origin";
}

const WRITE_MESSAGES = {
  origin_not_configured: "Changes are refused because TRAIL_ORIGIN is not set. Set it to the address Trail is opened at, such as http://localhost:3000, and restart.",
  cross_origin: "Changes are accepted only from Trail's own address.",
};
const logged = new Set();

/**
 * The 403 for a refused write: JSON, never stored. Logs each reason once per
 * process, without header values (they come from the client).
 *
 * @param {"origin_not_configured" | "cross_origin"} problem
 */
export function writeRefusal(problem) {
  if (!logged.has(problem)) {
    logged.add(problem);
    console.warn(`Trail: refused a state-changing request (${problem}). ${problem === "origin_not_configured" ? WRITE_MESSAGES[problem] : "Its Origin was not TRAIL_ORIGIN."}`);
  }
  return Response.json(
    { error: { code: problem, message: WRITE_MESSAGES[problem] } },
    { status: 403, headers: { "cache-control": "no-store" } },
  );
}

/** e.g. "scrypt:16384:8:1:<salt>:<hash>", base64url. */
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const { N, r, p, keylen } = SCRYPT;
  const hash = await scrypt(password.normalize("NFC"), salt, keylen, { N, r, p });
  return ["scrypt", N, r, p, salt.toString("base64url"), hash.toString("base64url")].join(":");
}

/** Constant-time check. A malformed hash never matches. */
export async function verifyPassword(password, stored) {
  const match = HASH_FORMAT.exec(stored ?? "");
  if (!match || typeof password !== "string" || password.length > 1024) return false;
  const [, N, r, p, salt, expected] = match;
  const want = Buffer.from(expected, "base64url");
  try {
    const got = await scrypt(password.normalize("NFC"), Buffer.from(salt, "base64url"), want.length, {
      N: Number(N),
      r: Number(r),
      p: Number(p),
    });
    return crypto.timingSafeEqual(got, want);
  } catch {
    return false;
  }
}

/**
 * Sessions are bound to the current password hash as well as the secret, so
 * a new TRAIL_PASSWORD_HASH (a new password, or even the same one hashed
 * again with a new salt) ends every session made before it. The cookie holds
 * neither: only an expiry and the signature.
 */
function signature(secret, passwordHash, payload) {
  const credential = crypto.createHash("sha256").update(passwordHash).digest("base64url");
  return crypto.createHmac("sha256", secret).update(`trail-session:${credential}:${payload}`).digest("base64url");
}

/** A cookie value: "v2.<expires ms>.<signature>". */
export function signSession(secret, passwordHash, now = Date.now()) {
  const payload = `v2.${now + SESSION_MAX_AGE_SECONDS * 1000}`;
  return `${payload}.${signature(secret, passwordHash, payload)}`;
}

/** @returns {{ expiresAt: number } | null} */
export function verifySession(secret, passwordHash, value, now = Date.now()) {
  if (typeof value !== "string" || value.length > 200) return null;
  const match = /^(v2\.(\d{13}))\.([\w-]{43})$/.exec(value);
  if (!match) return null;
  const [, payload, expires, given] = match;
  const want = Buffer.from(signature(secret, passwordHash, payload));
  const got = Buffer.from(given);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  const expiresAt = Number(expires);
  // Also refuse sessions further ahead than one lifetime: a leaked secret
  // shouldn't allow cookies that never expire.
  if (expiresAt <= now || expiresAt > now + SESSION_MAX_AGE_SECONDS * 1000) return null;
  return { expiresAt };
}

/** A random value good enough for TRAIL_SESSION_SECRET. */
export function newSecret() {
  return crypto.randomBytes(32).toString("base64url");
}

/**
 * Where to go after signing in. Only same-site paths: anything that could
 * leave the site (`//host`, `/\host`, a scheme) becomes "/".
 */
export function safeNextPath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 2048) return "/";
  if (value.startsWith("//") || value.startsWith("/\\") || /[\u0000-\u001f]/.test(value)) return "/";
  if (value.startsWith("/login") || value.startsWith("/api/auth")) return "/";
  return value;
}
