import "server-only";

import fs from "node:fs";
import path from "node:path";
import type { PrototypeMetadata } from "@/lib/metadata.mjs";
import {
  discoverPrototypes,
  thumbnailFileName,
  thumbnailsDir,
} from "@/lib/prototype-discovery.mjs";

export type { PrototypeMetadata };

export type Prototype = PrototypeMetadata & {
  slug: string;
  thumbnails: { light: string; dark: string } | null;
};

const ROOT = process.cwd();

function readThumbnails(slug: string, version: string) {
  const light = thumbnailFileName(slug, "light");
  const dark = thumbnailFileName(slug, "dark");
  const exists = (file: string) =>
    fs.existsSync(path.join(thumbnailsDir(ROOT), file));
  if (!exists(light) || !exists(dark)) return null;
  const v = encodeURIComponent(version);
  return {
    light: `/thumbnails/${light}?v=${v}`,
    dark: `/thumbnails/${dark}?v=${v}`,
  };
}

/**
 * Every prototype, newest `updatedAt` first. Runs on the server at build
 * time. Any discovery problem (bad folder name, missing or invalid
 * metadata.json) fails the build loudly, so agents fix it.
 */
export function getPrototypes(): Prototype[] {
  const { prototypes, errors } = discoverPrototypes(ROOT);
  if (errors.length > 0) {
    throw new Error(`Invalid prototypes:\n- ${errors.join("\n- ")}`);
  }
  return prototypes
    .map(({ slug, metadata }) => ({
      ...metadata,
      slug,
      thumbnails: readThumbnails(slug, metadata.updatedAt),
    }))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

/**
 * Single lookup by slug. Kept for the planned public route `/p/<slug>`
 * (ROADMAP M2, R19), which must check `public` server-side and 404 otherwise.
 */
export function getPrototype(slug: string): Prototype | undefined {
  return getPrototypes().find((p) => p.slug === slug);
}
