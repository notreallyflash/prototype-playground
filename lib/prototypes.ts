import "server-only";

import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import type { PrototypeMetadata } from "@/lib/metadata.mjs";
import {
  discoverPrototypes,
  thumbnailFileName,
  thumbnailsDir,
} from "@/lib/prototype-discovery.mjs";
import { assertPublicRoutesCurrent } from "@/lib/public-routes.mjs";

export type { PrototypeMetadata };

export type Prototype = PrototypeMetadata & {
  slug: string;
  thumbnails: { light: string; dark: string } | null;
};

const ROOT = process.cwd();

// Fails any production build, including a plain `next build`, whose generated
// /p/<slug> routes don't match the metadata. Build only: on a running server
// a mismatch must give a 404 (requirePublicPrototype), not an error.
if (process.env.NEXT_PHASE === "phase-production-build") {
  assertPublicRoutesCurrent(ROOT);
}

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

/** Single lookup by slug. */
export function getPrototype(slug: string): Prototype | undefined {
  return getPrototypes().find((p) => p.slug === slug);
}

/**
 * The check every generated /p/<slug> page makes for itself, on each request:
 * anything that isn't public right now is a 404, even if its route exists.
 */
export function requirePublicPrototype(slug: string): Prototype {
  const prototype = getPrototype(slug);
  if (prototype?.public !== true) notFound();
  return prototype;
}
