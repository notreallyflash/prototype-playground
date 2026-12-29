import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { SIGN_OUT_COOKIE } from "@/lib/unsaved";
import { clientKey, SignInLimiter } from "./rate-limit.mjs";
import {
  gateEnabled,
  readAccessConfig,
  safeNextPath,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSession,
  trustedOrigin,
  verifyPassword,
  writeOriginProblem,
  writeRefusal,
} from "./core.mjs";

// One limiter per server process. See rate-limit.mjs for hosts with several.
const limiter = new SignInLimiter();

// A relative Location keeps the browser on the host it used, so the cookie
// set here is sent with the next request (127.0.0.1 and localhost differ).
const back = (_request: NextRequest, to: string) =>
  new NextResponse(null, { status: 303, headers: { location: to, "cache-control": "no-store" } });

function closed() {
  return new Response("Trail is not configured, so it is closed.", { status: 503, headers: { "cache-control": "no-store" } });
}

/**
 * Everything that stops a sign-in or sign-out before it starts. Both change
 * state, so they follow the rule for every write (D-21): the Origin must be
 * exactly TRAIL_ORIGIN, never a missing one, and never one inferred from
 * Host, X-Forwarded-* or Referer. Without TRAIL_ORIGIN nobody can sign in.
 * `npm run check:access` requires this as the first statement of both.
 */
async function authWriteDenied(request: NextRequest): Promise<Response | null> {
  if (!gateEnabled()) return back(request, "/");
  const config = readAccessConfig();
  if (!config.ok || trustedOrigin(config, request.headers) === null) return closed();
  const problem = writeOriginProblem(config, request.method, request.headers);
  return problem ? writeRefusal(problem) : null;
}

/** The configuration, once authWriteDenied has passed. */
function passedConfig() {
  const config = readAccessConfig();
  if (!config.ok || config.origin === null) throw new Error("authWriteDenied must run first");
  return { ...config, origin: config.origin };
}

export async function signIn(request: NextRequest) {
  const denied = await authWriteDenied(request);
  if (denied) return denied;
  const config = passedConfig();

  const form = await request.formData().catch(() => null);
  const next = safeNextPath(form?.get("next"));
  const retry = (error: string) => {
    const url = new URLSearchParams({ error });
    if (next !== "/") url.set("next", next);
    return back(request, `/login?${url}`);
  };

  // Checked before the password, so a refused attempt learns nothing.
  const client = clientKey(request.headers);
  const limit = limiter.begin(client);
  if (!limit.allowed) {
    const response = retry(limit.reason === "client" ? "rate" : "busy");
    response.headers.set("retry-after", String(limit.retryAfterSeconds));
    return response;
  }
  if (!(await verifyPassword(form?.get("password"), config.passwordHash))) return retry("invalid");

  limiter.succeed(client);
  const response = back(request, next);
  response.cookies.set(SESSION_COOKIE, signSession(config.secret, config.passwordHash), {
    httpOnly: true,
    // From TRAIL_ORIGIN, never from X-Forwarded-Proto.
    secure: config.origin.startsWith("https:"),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}

export async function signOut(request: NextRequest) {
  const denied = await authWriteDenied(request);
  if (denied) return denied;
  const config = passedConfig();
  const response = back(request, "/login");
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  // Tells every tab to forget unsaved input (lib/unsaved.ts). It grants nothing
  // and holds no secret, so scripts may read it. It outlives any tab.
  response.cookies.set(SIGN_OUT_COOKIE, crypto.randomUUID(), {
    secure: config.origin.startsWith("https:"),
    sameSite: "lax",
    path: "/",
    maxAge: 400 * 24 * 60 * 60,
  });
  return response;
}
