// Reading the build-time allowlist, for proxy.ts. Kept apart from
// public-files.mjs, which writes it at build time and reads prototypes:
// the proxy's bundle must not include discovery code. Types: allowlist.d.mts.
import fs from "node:fs";
import path from "node:path";

export const PUBLIC_FILES_NAME = "trail-public-files.json";

/** @returns {{ files: Set<string>, publicSlugs: Set<string> }} empty if unreadable (fail closed) */
export function readPublicFiles(distDir) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(distDir, PUBLIC_FILES_NAME), "utf8"));
    return { files: new Set(data.files), publicSlugs: new Set(data.publicSlugs) };
  } catch {
    return { files: new Set(), publicSlugs: new Set() };
  }
}
