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

/** Is the gate on? Always in production builds; never in `next dev`. */
export function gateEnabled(env = process.env) {
  return env.NODE_ENV === "production";
}

/**
 * Reads the two secrets. Never returns their values in `problems`, only what
 * is wrong, so the result is safe to log.
 *
 * @returns {{ ok: true, secret: string, passwordHash: string } | { ok: false, problems: string[] }}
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
    problems.push("TRAIL_ORIGIN must be an https origin, scheme and host only, such as https://<your domain> (http only for localhost)");
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, secret, passwordHash, origin };
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * TRAIL_ORIGIN: the one address a hosted Trail is reached at. When set, the
 * sign-in checks and redirects use it instead of the Host and X-Forwarded-*
 * headers, which a client can forge unless a proxy overwrites them. Required
 * for any hosted release (C-15); unset for local use.
 *
 * @returns {string | null | undefined} the origin, null when unset, undefined when invalid
 */
function readOrigin(value) {
  if (value === undefined || value.trim() === "") return null;
  try {
    const url = new URL(value.trim());
    if (url.origin !== value.trim().replace(/\/$/, "")) return undefined;
    if (url.protocol === "https:" || (url.protocol === "http:" && LOOPBACK.has(url.hostname))) return url.origin;
  } catch {}
  return undefined;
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

function signature(secret, payload) {
  return crypto.createHmac("sha256", secret).update(`trail-session:${payload}`).digest("base64url");
}

/** A cookie value: "v1.<expires ms>.<signature>". */
export function signSession(secret, now = Date.now()) {
  const payload = `v1.${now + SESSION_MAX_AGE_SECONDS * 1000}`;
  return `${payload}.${signature(secret, payload)}`;
}

/** @returns {{ expiresAt: number } | null} */
export function verifySession(secret, value, now = Date.now()) {
  if (typeof value !== "string" || value.length > 200) return null;
  const match = /^(v1\.(\d{13}))\.([\w-]{43})$/.exec(value);
  if (!match) return null;
  const [, payload, expires, given] = match;
  const want = Buffer.from(signature(secret, payload));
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
