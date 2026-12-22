import "server-only";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  configuredOrigin,
  gateEnabled,
  readAccessConfig,
  SESSION_COOKIE,
  trustedOrigin,
  verifySession,
  writeOriginProblem,
  writeRefusal,
} from "./core.mjs";

/**
 * The second layer of the gate (the first is proxy.ts). Every private page,
 * its `generateMetadata`, every API route and every function that reads
 * private data calls one of these. `npm run check:access` fails if a page or
 * route doesn't.
 *
 * In `next dev` there is no gate (D-06), so these always allow.
 */
export async function hasAccess(): Promise<boolean> {
  if (!gateEnabled()) return true;
  // Read the cookie first, even when the result is already known: it makes
  // the page dynamic, so the check runs on every request and is never baked
  // into a page prerendered at build time.
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  const config = readAccessConfig();
  if (!config.ok) return false;
  // Without TRAIL_ORIGIN, only requests addressed to this computer (C-15).
  if (trustedOrigin(config, await headers()) === null) return false;
  return verifySession(config.secret, config.passwordHash, value) !== null;
}

/**
 * Can the sign-in form be used for this request? False when the secrets are
 * missing or invalid, or TRAIL_ORIGIN is not set: signing in changes state,
 * so it needs TRAIL_ORIGIN even on this computer (D-21).
 */
export async function signInAvailable(): Promise<boolean> {
  const config = readAccessConfig();
  return config.ok && config.origin !== null && trustedOrigin(config, await headers()) !== null;
}

/** For pages and `generateMetadata`: signed out goes to the sign-in page. */
export async function requireAccess(): Promise<void> {
  if (!(await hasAccess())) redirect("/login");
}

/**
 * For API routes: returns a 401 response to send back, or null when access
 * is allowed.
 *
 *     const denied = await apiAccessDenied();
 *     if (denied) return denied;
 */
export async function apiAccessDenied(): Promise<Response | null> {
  if (await hasAccess()) return null;
  return Response.json({ error: "Sign in to Trail first." }, { status: 401, headers: { "cache-control": "no-store" } });
}

/**
 * For API handlers that change state (POST, PUT, PATCH, DELETE): first the
 * origin (D-21), then the session. Returns a 403 when the request's Origin
 * isn't exactly TRAIL_ORIGIN (or TRAIL_ORIGIN isn't set), a 401 when signed
 * out, or null when the change is allowed. Applies in `next dev` too.
 *
 *     export async function POST(request: Request) {
 *       const denied = await apiWriteDenied(request);
 *       if (denied) return denied;
 */
export async function apiWriteDenied(request: Request): Promise<Response | null> {
  const problem = writeOriginProblem({ origin: configuredOrigin() }, request.method, request.headers);
  if (problem) return writeRefusal(problem);
  return apiAccessDenied();
}
