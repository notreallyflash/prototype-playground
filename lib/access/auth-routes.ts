import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { clientKey, SignInLimiter } from "./rate-limit.mjs";
import {
  gateEnabled,
  readAccessConfig,
  safeNextPath,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSession,
  verifyPassword,
} from "./core.mjs";

// One limiter per server process. See rate-limit.mjs for hosts with several.
const limiter = new SignInLimiter();

// A relative Location keeps the browser on the host it used, so the cookie
// set here is sent with the next request (127.0.0.1 and localhost differ).
const back = (_request: NextRequest, to: string) =>
  new NextResponse(null, { status: 303, headers: { location: to, "cache-control": "no-store" } });

/**
 * Cross-site form posts are refused. Browsers send Origin on every POST, and
 * Sec-Fetch-Site on most.
 * - With TRAIL_ORIGIN (hosted), Origin must equal it exactly; no header the
 *   client could forge is consulted.
 * - Without it (local), Origin must name the host the request was sent to.
 *   A request with no Origin can't come from a browser form on another site.
 */
function crossSite(request: NextRequest, trustedOrigin: string | null) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite !== null && fetchSite !== "same-origin") return true;
  const origin = request.headers.get("origin");
  if (trustedOrigin !== null) return origin !== trustedOrigin;
  if (origin === null) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

function closed() {
  return new Response("Trail is not configured, so it is closed.", { status: 503, headers: { "cache-control": "no-store" } });
}

export async function signIn(request: NextRequest) {
  if (!gateEnabled()) return back(request, "/");
  const config = readAccessConfig();
  if (!config.ok) return closed();
  if (crossSite(request, config.origin)) return new Response("Forbidden", { status: 403 });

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
  response.cookies.set(SESSION_COOKIE, signSession(config.secret), {
    httpOnly: true,
    // Hosted: from TRAIL_ORIGIN, never from X-Forwarded-Proto.
    secure: config.origin !== null ? config.origin.startsWith("https:") : request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}

export async function signOut(request: NextRequest) {
  if (!gateEnabled()) return back(request, "/");
  const config = readAccessConfig();
  if (crossSite(request, config.ok ? config.origin : null)) return new Response("Forbidden", { status: 403 });
  const response = back(request, "/login");
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
