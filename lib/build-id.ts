import "server-only";

import fs from "node:fs";
import path from "node:path";

/**
 * The id of the production build being served, as `next build` wrote it, or
 * "development" when there is none (`npm run dev`). It says which Trail a
 * review was made on. Signed-in pages only: it is not a secret, but it is
 * nobody else's business.
 */
export function readBuildId(): string {
  if (process.env.NODE_ENV !== "production") return "development";
  try {
    return fs.readFileSync(path.join(process.cwd(), ".next", "BUILD_ID"), "utf8").trim().slice(0, 64) || "unknown";
  } catch {
    return "unknown";
  }
}
