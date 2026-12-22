// The production gate (D-16, D-17). Deny by default: with no `matcher`, it
// sees every request, including built files (/_next/static), the image
// optimizer and thumbnails. A signed-out visitor gets only the sign-in page,
// public prototypes and the files those load (the build-time allowlist).
//
// This is the first layer. Pages, API routes and data functions check access
// again themselves (lib/access/server.ts), so a mistake here doesn't open
// anything on its own. Writes must also come from TRAIL_ORIGIN (D-21).
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import {
  gateEnabled,
  isLoopbackHost,
  readAccessConfig,
  SESSION_COOKIE,
  trustedOrigin,
  verifySession,
  writeOriginProblem,
  writeRefusal,
} from "@/lib/access/core.mjs";
// Only small modules without discovery: the proxy bundle stays minimal.
import { readPublicFiles } from "@/lib/access/allowlist.mjs";
import { parseThumbnailFile } from "@/lib/thumbnail-name.mjs";

let allowlist: ReturnType<typeof readPublicFiles> | undefined;
const getAllowlist = () => (allowlist ??= readPublicFiles(path.join(process.cwd(), ".next")));

let warned = false;
let warnedOrigin = false;

const OPEN_PAGES = new Set(["/login", "/api/auth/login", "/api/auth/logout"]);

function refuse(status: number, message: string) {
  return new NextResponse(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

export default function proxy(request: NextRequest) {
  if (!gateEnabled()) {
    // `next dev` has no gate (D-06), so it answers only requests addressed to
    // this computer. `npm run dev` also listens on 127.0.0.1 only (C-16); this
    // covers a dev server started on another address, and DNS rebinding.
    if (!isLoopbackHost(request.headers.get("host"))) {
      return refuse(403, "Trail's development server only answers on this computer.");
    }
    return NextResponse.next();
  }

  const config = readAccessConfig();
  if (!config.ok) {
    if (!warned) {
      console.error(`Trail access gate: refusing every request.\n- ${config.problems.join("\n- ")}`);
      warned = true;
    }
    return refuse(503, "Trail is not configured, so it is closed.");
  }
  // Without TRAIL_ORIGIN, only requests addressed to this computer are served.
  const origin = trustedOrigin(config, request.headers);
  if (origin === null) {
    if (!warnedOrigin) {
      console.error("Trail access gate: refusing requests to other addresses. Set TRAIL_ORIGIN to serve Trail beyond this computer.");
      warnedOrigin = true;
    }
    return refuse(503, "Trail is not configured for this address, so it is closed.");
  }
  // Every state-changing request, signed in or not and sign-in included,
  // must come from TRAIL_ORIGIN exactly (D-21). API handlers check again
  // (apiWriteDenied), as the sign-in routes do.
  const writeProblem = writeOriginProblem(config, request.method, request.headers);
  if (writeProblem) return writeRefusal(writeProblem);

  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/_next/image")) return refuse(404, "Not found");
  const signedIn = verifySession(config.secret, config.passwordHash, request.cookies.get(SESSION_COOKIE)?.value) !== null;

  if (signedIn) {
    const response = NextResponse.next();
    if (pathname.startsWith("/_next/static/")) {
      // Built files are cached publicly for a year by default. Private ones
      // must never sit in a shared cache; public ones keep their caching.
      if (!getAllowlist().files.has(pathname)) response.headers.set("cache-control", "private, max-age=31536000, immutable");
    } else if (!pathname.startsWith("/thumbnails/")) {
      // Pages, router data and API responses are for this person only, and
      // never stored (finding 4). Thumbnails set their own private caching.
      response.headers.set("cache-control", "private, no-store");
    }
    return response;
  }

  const { files, publicSlugs } = getAllowlist();
  if (OPEN_PAGES.has(pathname) || files.has(pathname)) return NextResponse.next();
  // Public prototypes. Their pages check `public` again on every request;
  // unknown and private slugs get the same 404, never a sign-in redirect.
  if (pathname === "/p" || pathname.startsWith("/p/")) return NextResponse.next();
  const thumbnail = pathname.startsWith("/thumbnails/") ? parseThumbnailFile(pathname.slice(12)) : null;
  if (thumbnail && publicSlugs.has(thumbnail.slug)) return NextResponse.next();

  const isPage =
    (request.method === "GET" || request.method === "HEAD") &&
    !pathname.startsWith("/_next/") &&
    !pathname.startsWith("/api/") &&
    !pathname.startsWith("/thumbnails/") &&
    !/\.[a-z0-9]+$/i.test(pathname);
  if (isPage) {
    // TRAIL_ORIGIN, or the loopback address the browser used (127.0.0.1 and
    // localhost differ, and the cookie must come back). Never another Host.
    const login = new URL("/login", origin);
    if (pathname !== "/") login.searchParams.set("next", pathname + request.nextUrl.search);
    const response = NextResponse.redirect(login);
    response.headers.set("cache-control", "no-store");
    return response;
  }
  return refuse(401, "Sign in to Trail first.");
}
