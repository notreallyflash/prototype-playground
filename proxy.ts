// The production gate (D-16, D-17). Deny by default: with no `matcher`, it
// sees every request, including built files (/_next/static), the image
// optimizer and thumbnails. A signed-out visitor gets only the sign-in page,
// public prototypes and the files those load (the build-time allowlist).
//
// This is the first layer. Pages, API routes and data functions check access
// again themselves (lib/access/server.ts), so a mistake here doesn't open
// anything on its own.
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { gateEnabled, readAccessConfig, SESSION_COOKIE, verifySession } from "@/lib/access/core.mjs";
// Only small modules without discovery: the proxy bundle stays minimal.
import { readPublicFiles } from "@/lib/access/allowlist.mjs";
import { parseThumbnailFile } from "@/lib/thumbnail-name.mjs";

let allowlist: ReturnType<typeof readPublicFiles> | undefined;
const getAllowlist = () => (allowlist ??= readPublicFiles(path.join(process.cwd(), ".next")));

let warned = false;

const OPEN_PAGES = new Set(["/login", "/api/auth/login", "/api/auth/logout"]);

function refuse(status: number, message: string) {
  return new NextResponse(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

export default function proxy(request: NextRequest) {
  if (!gateEnabled()) return NextResponse.next();

  const config = readAccessConfig();
  if (!config.ok) {
    if (!warned) {
      console.error(`Trail access gate: refusing every request.\n- ${config.problems.join("\n- ")}`);
      warned = true;
    }
    return refuse(503, "Trail is not configured, so it is closed.");
  }

  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/_next/image")) return refuse(404, "Not found");
  const signedIn = verifySession(config.secret, request.cookies.get(SESSION_COOKIE)?.value) !== null;

  if (signedIn) {
    const response = NextResponse.next();
    // Built files are cached publicly for a year by default. Private ones
    // must never sit in a shared cache.
    if (pathname.startsWith("/_next/static/") && !getAllowlist().files.has(pathname)) {
      response.headers.set("cache-control", "private, max-age=31536000, immutable");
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
    // On the host the browser used (127.0.0.1 and localhost differ), so the
    // session cookie set after sign-in is sent back. Not cacheable.
    // Hosted, TRAIL_ORIGIN is used, never a client's Host header.
    const login = new URL("/login", config.origin ?? `${request.nextUrl.protocol}//${request.headers.get("host") ?? request.nextUrl.host}`);
    if (pathname !== "/") login.searchParams.set("next", pathname + request.nextUrl.search);
    const response = NextResponse.redirect(login);
    response.headers.set("cache-control", "no-store");
    return response;
  }
  return refuse(401, "Sign in to Trail first.");
}
