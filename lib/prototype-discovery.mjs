// The single source of truth for finding prototypes and naming their
// thumbnails. Plain JS so both the app (lib/prototypes.ts) and the Node
// scripts in /scripts use exactly the same rules. Types: prototype-discovery.d.mts.
import fs from "node:fs";
import path from "node:path";
import { validateMetadata } from "./metadata.mjs";

export const THEMES = ["light", "dark"];

/** Each prototype's documentation, shown in the app at /how-it-works/<slug>. */
export const DOC_FILE = "HOW_IT_WORKS.md";

export function prototypesDir(root) {
  return path.join(root, "app", "prototypes");
}

// Outside public/: thumbnails are served by app/thumbnails/[file]/route.ts,
// which checks access, never as open static files.
export function thumbnailsDir(root) {
  return path.join(root, "thumbnails");
}

export { thumbnailFileName, parseThumbnailFile } from "./thumbnail-name.mjs";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Next.js folders that are never prototypes: private (`_x`), route groups
 * (`(x)`), dynamic segments (`[x]`) and dotfiles.
 */
function isReservedFolder(name) {
  return /^[_.([@]/.test(name);
}

/**
 * Every folder under app/prototypes must be a valid prototype. Problems are
 * returned, not thrown, so the app can fail the build and scripts can report.
 *
 * @param {string} root  repository root
 * @returns {{ prototypes: { slug: string, metadata: import("./metadata.mjs").PrototypeMetadata }[], errors: string[] }}
 */
export function discoverPrototypes(root) {
  const dir = prototypesDir(root);
  const prototypes = [];
  const errors = [];
  if (!fs.existsSync(dir)) return { prototypes, errors };

  const folders = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !isReservedFolder(entry.name))
    .map((entry) => entry.name)
    .sort();

  for (const slug of folders) {
    const where = `app/prototypes/${slug}`;
    if (!SLUG.test(slug)) {
      errors.push(`${where}: folder name must be kebab-case (a-z, 0-9, hyphens)`);
      continue;
    }
    const file = path.join(dir, slug, "metadata.json");
    if (!fs.existsSync(file)) {
      errors.push(`${where}: missing metadata.json`);
      continue;
    }
    let data;
    try {
      data = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
      errors.push(`${where}/metadata.json: not valid JSON (${error.message})`);
      continue;
    }
    const problems = validateMetadata(data);
    if (problems.length > 0) {
      errors.push(...problems.map((p) => `${where}/metadata.json: ${p}`));
      continue;
    }
    prototypes.push({ slug, metadata: data });
  }

  return { prototypes, errors };
}
