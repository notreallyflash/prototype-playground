// Fails if a page or API route could forget its own access check. The proxy
// is the first layer; this keeps the second one (D-16) from being skipped
// silently, which the experiments showed is easy (ACCESS_ARCHITECTURE.md,
// weakness 3).
//
//   npm run check:access      (part of npm run verify)
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

/** Open by design. Each needs a reason. */
const OPEN = {
  "app/login/page.tsx": "the sign-in page",
  "app/api/auth/login/route.ts": "signing in",
  "app/api/auth/logout/route.ts": "signing out",
  "app/thumbnails/[file]/route.ts": "checks hasAccess or a public prototype itself",
};

export function checkAccess(root = ROOT) {
  const problems = [];
  const files = fs
    .readdirSync(path.join(root, "app"), { recursive: true })
    .map((file) => `app/${file.replaceAll("\\", "/")}`)
    .filter((file) => /\/(page|route)\.(tsx?|jsx?|mjs)$/.test(file) || /^app\/(page|route)\./.test(file));

  for (const file of files) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    const count = (pattern) => source.match(pattern)?.length ?? 0;
    if (file.startsWith("app/p/")) {
      if (count(/requirePublicPrototype\(/g) < 2) problems.push(`${file}: a public page must call requirePublicPrototype in the page and in generateMetadata`);
      continue;
    }
    if (OPEN[file]) {
      if (file === "app/thumbnails/[file]/route.ts" && count(/hasAccess\(/g) < 1) problems.push(`${file}: must call hasAccess()`);
      continue;
    }
    if (/\/route\.\w+$/.test(file) || /^app\/route\./.test(file)) {
      if (count(/apiAccessDenied\(/g) < 1) problems.push(`${file}: an API route must start with \`const denied = await apiAccessDenied(); if (denied) return denied;\``);
      continue;
    }
    if (count(/await requireAccess\(\)/g) < 1) problems.push(`${file}: the page must call \`await requireAccess()\``);
    if (/export\s+const\s+metadata\b/.test(source)) {
      problems.push(`${file}: use generateMetadata with \`await requireAccess()\`, not a metadata export (titles are private too)`);
    }
    if (/export\s+(async\s+)?function\s+generateMetadata/.test(source) && count(/await requireAccess\(\)/g) < 2) {
      problems.push(`${file}: generateMetadata must call \`await requireAccess()\` too`);
    }
  }
  return { checked: files.length, problems };
}

if (process.argv[1]?.endsWith("check-access.mjs")) {
  const { checked, problems } = checkAccess();
  if (problems.length > 0) {
    console.error(`Access check failed:\n${problems.map((p) => `  ✗ ${p}`).join("\n")}`);
    process.exit(1);
  }
  console.log(`Access check: ${checked} pages and routes, each checks access (or is open by design).`);
}
