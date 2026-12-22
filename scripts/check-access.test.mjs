// Tests for the access checker (scripts/check-access.mjs): each kind of
// server entry point without its check is caught, a check that is only
// mentioned (in a comment, a string or a branch) doesn't count, and the
// open, allowlisted files still pass.
//
//   npm run test:access
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { checkAccess } from "./check-access.mjs";

const roots = [];
after(() => {
  for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
});

/** A throwaway project with these files; returns the checker's problems. */
function problemsFor(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "trail-check-access-"));
  roots.push(root);
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
  }
  return checkAccess(root).problems;
}

const GUARDED_PAGE = `import { requireAccess } from "@/lib/access/server";
export async function generateMetadata() { await requireAccess(); return { title: "x" }; }
export default async function Page() { await requireAccess(); return null; }`;
const GUARDED_ROUTE = `import { apiAccessDenied } from "@/lib/access/server";
export async function GET() {
  const denied = await apiAccessDenied();
  if (denied) return denied;
  return Response.json({ ok: true });
}`;

const AUTH_MODULE = `import { NextRequest } from "next/server";
async function authWriteDenied(request: NextRequest) { return null; }
export async function signIn(request: NextRequest) {
  const denied = await authWriteDenied(request);
  if (denied) return denied;
  return new Response();
}
export async function signOut(request: NextRequest) {
  const denied = await authWriteDenied(request);
  if (denied) return denied;
  return new Response();
}`;
const AUTH_FILES = {
  "app/api/auth/login/route.ts": `// Open by design.\nexport { signIn as POST } from "@/lib/access/auth-routes";`,
  "app/api/auth/logout/route.ts": `export { signOut as POST } from "@/lib/access/auth-routes";`,
  "lib/access/auth-routes.ts": AUTH_MODULE,
};
const writeRoute = (method, body) => ({ "app/api/x/route.ts": `export async function ${method}(request: Request) {\n${body}\n  return Response.json({ changed: true });\n}` });

describe("access checker", () => {
  test("correctly guarded entry points of every kind pass", () => {
    assert.deepEqual(
      problemsFor({
        "app/layout.tsx": `export const metadata = { title: "Trail" };\nexport default function RootLayout({ children }) { return children; }`,
        "app/icon.svg": "<svg/>",
        "app/page.tsx": GUARDED_PAGE,
        "app/prototypes/x/page.tsx": GUARDED_PAGE,
        "app/prototypes/x/layout.tsx": `import { requireAccess } from "@/lib/access/server";\nexport default async function L({ children }) { await requireAccess(); return children; }`,
        "app/prototypes/x/template.tsx": `export default async function T({ children }) { await requireAccess(); return children; }`,
        "app/api/x/route.ts": GUARDED_ROUTE,
        "app/api/y/route.ts": `export const dynamic = "force-dynamic";\nexport const POST = async (req) => { const denied = await apiWriteDenied(req); if (denied) { return denied; } return new Response(); };`,
        "app/api/z/route.ts": ["PUT", "PATCH", "DELETE"].map((m) => `export async function ${m}(request: Request) { const denied = await apiWriteDenied(request); if (denied) return denied; return new Response(); }`).join("\n"),
        ...AUTH_FILES,
        "app/prototypes/x/opengraph-image.tsx": `import { notFound } from "next/navigation";\nexport default async function Image() { if (!(await hasAccess())) notFound(); return null; }`,
        "app/prototypes/x/icon.tsx": `export default async function Icon() { await requireAccess(); return null; }`,
        "app/sitemap.ts": `export default async function sitemap() { if (!(await hasAccess())) return []; return []; }`,
        "app/prototypes/x/actions.ts": `"use server";\nexport async function save() { await requireAccess(); }`,
        "components/form.tsx": `export function Form() { async function act() { "use server"; await requireAccess(); } return act; }`,
        "app/p/pub/page.tsx": `export function generateMetadata() { const { title } = requirePublicPrototype("pub"); return { title }; }\nexport default function P() { requirePublicPrototype("pub"); return null; }`,
        "app/login/page.tsx": `export const metadata = { title: "Sign in" };\nexport default function Login() { return null; }`,
        "app/thumbnails/[file]/route.ts": `export async function GET() { const signedIn = await hasAccess(); return new Response(String(signedIn)); }`,
        "app/not-found.tsx": `import { hasAccess } from "@/lib/access/server";\nexport const metadata = { title: "Not found" };\nexport default async function NotFound() { return String(await hasAccess()); }`,
      }),
      [],
    );
  });

  test("the real repository passes", () => {
    assert.deepEqual(checkAccess().problems, []);
  });

  const cases = {
    "a not-found page that imports private data": {
      "app/not-found.tsx": `import { getPrototypes } from "@/lib/prototypes";\nexport default async function NotFound() { return (await getPrototypes()).length; }`,
    },
    "a not-found page that reads the entry-number register": {
      "app/not-found.tsx": `import register from "@/lib/entry-numbers.json";\nexport default function NotFound() { return register.next; }`,
    },
    "the root layout reading the register through a relative path": {
      "app/layout.tsx": `import { readRegister } from "../lib/entry-numbers.mjs";\nexport default function RootLayout({ children }) { readRegister(); return children; }`,
    },
    "the root layout importing prototypes through a relative path": {
      "app/layout.tsx": `import { getPrototypes } from "../lib/prototypes";\nexport default function RootLayout({ children }) { getPrototypes(); return children; }`,
    },
    "a nested not-found page that imports a prototype": {
      "app/prototypes/x/not-found.tsx": `import Secret from "@/app/prototypes/x/prototype";\nexport default function NotFound() { return Secret; }`,
    },
    "a not-found page with generateMetadata": {
      "app/not-found.tsx": `export async function generateMetadata() { return { title: "x" }; }\nexport default function NotFound() { return null; }`,
    },
    "a page without a check": { "app/prototypes/x/page.tsx": `export default async function Page() { return null; }` },
    "a page whose check is only in a comment": {
      "app/prototypes/x/page.tsx": `// await requireAccess();\nexport default async function Page() { /* await requireAccess() */ return null; }`,
    },
    "a page whose check is only in a string": { "app/prototypes/x/page.tsx": `export default async function Page() { "await requireAccess()"; return null; }` },
    "a page that checks only in a branch": {
      "app/prototypes/x/page.tsx": `export default async function Page({ a }) { if (a) { await requireAccess(); } return null; }`,
    },
    "a page that reads data before checking": {
      "app/prototypes/x/page.tsx": `export default async function Page() { const data = await load(); await requireAccess(); return data; }`,
    },
    "a page that calls the check without await": { "app/prototypes/x/page.tsx": `export default async function Page() { requireAccess(); return null; }` },
    "a page with a metadata export": { "app/prototypes/x/page.tsx": `export const metadata = { title: "Secret" };\nexport default async function Page() { await requireAccess(); return null; }` },
    "generateMetadata without a check": {
      "app/prototypes/x/page.tsx": `export async function generateMetadata() { return { title: "Secret" }; }\nexport default async function Page() { await requireAccess(); return null; }`,
    },
    "a page re-exported from elsewhere": { "app/prototypes/x/page.tsx": `export { default } from "./real-page";` },
    "a route without a check": { "app/api/x/route.ts": `export async function GET() { return Response.json({ secret: 1 }); }` },
    "a route that ignores the check's result": {
      "app/api/x/route.ts": `export async function GET() { const denied = await apiAccessDenied(); return Response.json({ secret: 1 }); }`,
    },
    "a route whose check is only in a comment": {
      "app/api/x/route.ts": `export async function POST() {\n  // const denied = await apiAccessDenied(); if (denied) return denied;\n  return new Response();\n}`,
    },
    "a route handler re-exported from elsewhere": { "app/api/x/route.ts": `export { handler as GET } from "./handler";` },
    "a route with export *": { "app/api/x/route.ts": `export * from "./handlers";` },
    "a layout without a check": { "app/prototypes/x/layout.tsx": `export default function L({ children }) { return children; }` },
    "a layout with a metadata export": {
      "app/prototypes/x/layout.tsx": `export const metadata = { title: "Secret" };\nexport default async function L({ children }) { await requireAccess(); return children; }`,
    },
    "a template without a check": { "app/prototypes/x/template.tsx": `export default function T({ children }) { return children; }` },
    "an Open Graph image route without a check": { "app/prototypes/x/opengraph-image.tsx": `export default function Image() { return null; }` },
    "a Twitter image route without a check": { "app/prototypes/x/twitter-image.tsx": `export default function Image() { return null; }` },
    "an icon route without a check": { "app/prototypes/x/icon.tsx": `export default function Icon() { return null; }` },
    "an apple-icon route without a check": { "app/prototypes/x/apple-icon.tsx": `export default function Icon() { return null; }` },
    "a sitemap without a check": { "app/sitemap.ts": `export default function sitemap() { return [{ url: "/prototypes/secret" }]; }` },
    "a robots route without a check": { "app/robots.ts": `export default function robots() { return {}; }` },
    "a manifest route without a check": { "app/manifest.ts": `export default function manifest() { return {}; }` },
    "generateImageMetadata without a check": {
      "app/prototypes/x/opengraph-image.tsx": `export function generateImageMetadata() { return [{ id: "secret" }]; }\nexport default async function Image() { await requireAccess(); return null; }`,
    },
    "a hasAccess guard that doesn't stop": {
      "app/prototypes/x/opengraph-image.tsx": `export default async function Image() { if (!(await hasAccess())) console.log("no"); return null; }`,
    },
    "a static Open Graph image in a prototype": { "app/prototypes/x/opengraph-image.png": "png" },
    "a static icon in a prototype": { "app/prototypes/x/icon.png": "png" },
    "a server action file without checks": { "app/prototypes/x/actions.ts": `"use server";\nexport async function save(data) { return data; }` },
    "a server action file with one unchecked action": {
      "lib/actions.ts": `"use server";\nexport async function ok() { await requireAccess(); }\nexport const bad = async () => 1;`,
    },
    "an inline server action without a check": {
      "components/form.tsx": `export function Form() { async function act() { "use server"; return 1; } return act; }`,
    },
    "the open root layout importing private data": {
      "app/layout.tsx": `import { getPrototypes } from "@/lib/prototypes";\nexport default function RootLayout({ children }) { return children; }`,
    },
    "the open root layout with generateMetadata": {
      "app/layout.tsx": `export async function generateMetadata() { return {}; }\nexport default function RootLayout({ children }) { return children; }`,
    },
    "the thumbnails route without hasAccess": {
      "app/thumbnails/[file]/route.ts": `export async function GET() { /* hasAccess() */ return new Response("img"); }`,
    },
    "a hand-written file in app/p": { "app/p/x/route.ts": GUARDED_ROUTE },
    "a public page without requirePublicPrototype": { "app/p/x/page.tsx": `export default function P() { return null; }` },
    // Writes (D-21): the origin is checked first, with the handler's own request.
    "a POST that checks only the session": writeRoute("POST", "  const denied = await apiAccessDenied();\n  if (denied) return denied;"),
    "a PUT that checks only the session": writeRoute("PUT", "  const denied = await apiAccessDenied();\n  if (denied) return denied;"),
    "a PATCH that checks only the session": writeRoute("PATCH", "  const denied = await apiAccessDenied();\n  if (denied) return denied;"),
    "a DELETE that checks only the session": writeRoute("DELETE", "  const denied = await apiAccessDenied();\n  if (denied) return denied;"),
    "a write without any check": writeRoute("POST", ""),
    "a write guard called without the request": writeRoute("POST", "  const denied = await apiWriteDenied();\n  if (denied) return denied;"),
    "a write guard given another request": {
      "app/api/x/route.ts": `const other = new Request("https://trail.example.test", { method: "POST" });\nexport async function POST(request: Request) { const denied = await apiWriteDenied(other); if (denied) return denied; return new Response(); }`,
    },
    "a write guard with an extra argument": writeRoute("PATCH", "  const denied = await apiWriteDenied(request, true);\n  if (denied) return denied;"),
    "a write guard without await": writeRoute("POST", "  const denied = apiWriteDenied(request);\n  if (denied) return denied;"),
    "a write that reads the body before checking": writeRoute("POST", "  const body = await request.json();\n  const denied = await apiWriteDenied(request);\n  if (denied) return denied;"),
    "a write that ignores the guard's result": writeRoute("DELETE", "  const denied = await apiWriteDenied(request);"),
    "a write handler with no request parameter": {
      "app/api/x/route.ts": `export async function POST() { const denied = await apiWriteDenied(request); if (denied) return denied; return new Response(); }`,
    },
    "a write handler defined as a value": { "app/api/x/route.ts": `const handler = makeHandler();\nexport const POST = handler;` },
    "an open route that accepts a write": {
      "app/thumbnails/[file]/route.ts": `export async function GET() { return new Response(String(await hasAccess())); }\nexport async function POST(request: Request) { return new Response(); }`,
    },
    "a sign-in route that re-exports another handler": { ...AUTH_FILES, "app/api/auth/login/route.ts": `export { signOut as POST } from "@/lib/access/auth-routes";` },
    "a sign-in route from another module": { ...AUTH_FILES, "app/api/auth/login/route.ts": `export { signIn as POST } from "./elsewhere";` },
    "a sign-in route with its own handler": {
      ...AUTH_FILES,
      "app/api/auth/login/route.ts": `export async function POST(request: Request) { return new Response(); }`,
    },
    "a sign-in route with a second export": {
      ...AUTH_FILES,
      "app/api/auth/logout/route.ts": `export { signOut as POST } from "@/lib/access/auth-routes";\nexport { signOut as DELETE } from "@/lib/access/auth-routes";`,
    },
    "sign-in that doesn't check the origin first": {
      ...AUTH_FILES,
      "lib/access/auth-routes.ts": AUTH_MODULE.replace("export async function signIn(request: NextRequest) {\n", "export async function signIn(request: NextRequest) {\n  await request.formData();\n"),
    },
    "sign-out without the origin check": {
      ...AUTH_FILES,
      "lib/access/auth-routes.ts": AUTH_MODULE.replace(/(signOut\(request: NextRequest\) \{\n)  const denied = await authWriteDenied\(request\);\n  if \(denied\) return denied;\n/, "$1"),
    },
    "sign-in routes without their handler module": { "app/api/auth/login/route.ts": AUTH_FILES["app/api/auth/login/route.ts"] },
  };
  for (const [name, files] of Object.entries(cases)) {
    test(`catches ${name}`, () => {
      const problems = problemsFor(files);
      assert.ok(problems.length > 0, `not caught: ${name}`);
    });
  }
});
