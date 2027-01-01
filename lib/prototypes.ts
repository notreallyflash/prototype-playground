import "server-only";

import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/access/server";
import { readRegister } from "@/lib/entry-numbers.mjs";
import type { Stage } from "@/lib/lifecycle.mjs";
import type { PrototypeMetadata } from "@/lib/metadata.mjs";
import {
  DOC_FILE,
  discoverPrototypes,
  prototypesDir,
  thumbnailFileName,
  thumbnailsDir,
} from "@/lib/prototype-discovery.mjs";
import { assertPublicRoutesCurrent } from "@/lib/public-routes.mjs";
import { RECORD_FILE, recordStage } from "@/lib/records.mjs";

export type { PrototypeMetadata };

export type Prototype = PrototypeMetadata & {
  slug: string;
  thumbnails: { light: string; dark: string } | null;
};

/**
 * A prototype as the signed-in gallery sees it: with its permanent entry
 * number (D-19), or null if it has none yet (`check:metadata` fails then).
 * `stage` is the one its RECORD.md states, or null without a sound record
 * (`test:units` fails then). Public code paths use Prototype, which has
 * neither: a record is private, like the number.
 */
export type GalleryPrototype = Prototype & { entry: number | null; stage: Stage | null };

const ROOT = process.cwd();

// Fails any production build, including a plain `next build`, whose generated
// /p/<slug> routes don't match the metadata. Build only: on a running server
// a mismatch must give a 404 (requirePublicPrototype), not an error.
if (process.env.NEXT_PHASE === "phase-production-build") {
  assertPublicRoutesCurrent(ROOT);
}

/** The version is the image's own date, so a browser never keeps an old one after a new capture. */
function readThumbnails(slug: string) {
  const light = thumbnailFileName(slug, "light");
  const dark = thumbnailFileName(slug, "dark");
  const url = (file: string) => {
    const stat = fs.statSync(path.join(thumbnailsDir(ROOT), file), { throwIfNoEntry: false });
    return stat ? `/thumbnails/${file}?v=${Math.round(stat.mtimeMs)}` : null;
  };
  const [lightUrl, darkUrl] = [url(light), url(dark)];
  return lightUrl && darkUrl ? { light: lightUrl, dark: darkUrl } : null;
}

/**
 * Every prototype, newest `updatedAt` first, with no access check. Only for
 * this file: callers use getPrototypes (signed in) or requirePublicPrototype.
 * Any discovery problem (bad folder name, missing or invalid metadata.json)
 * throws, so agents fix it.
 */
function readPrototypes(): Prototype[] {
  const { prototypes, errors } = discoverPrototypes(ROOT);
  if (errors.length > 0) {
    throw new Error(`Invalid prototypes:\n- ${errors.join("\n- ")}`);
  }
  return prototypes
    .map(({ slug, metadata }) => ({
      ...metadata,
      slug,
      thumbnails: readThumbnails(slug),
    }))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

/** A prototype's RECORD.md, read by the slug discovery found, never by one asked for. */
function readRecord(slug: string): string | null {
  try {
    return fs.readFileSync(path.join(prototypesDir(ROOT), slug, RECORD_FILE), "utf8");
  } catch {
    return null;
  }
}

/**
 * Every prototype, for signed-in visitors only (private data). The only
 * reader of the entry-number register: the public functions below never
 * read it, so nothing public can carry a number.
 */
export async function getPrototypes(): Promise<GalleryPrototype[]> {
  await requireAccess();
  const { entries } = readRegister(ROOT);
  return readPrototypes().map((p) => ({
    ...p,
    entry: Object.hasOwn(entries, p.slug) ? entries[p.slug] : null,
    stage: recordStage(readRecord(p.slug) ?? ""),
  }));
}

/** Single lookup by slug, for signed-in visitors only. */
export async function getPrototype(slug: string): Promise<GalleryPrototype | undefined> {
  return (await getPrototypes()).find((p) => p.slug === slug);
}

/**
 * A prototype with the text of its HOW_IT_WORKS.md, for signed-in visitors
 * only: getPrototype checks access. Documentation is never public, even for
 * a public prototype (it describes the code). The file is read by the slug
 * discovery found, never by the one asked for, so no path can be made up.
 */
export async function getPrototypeDoc(
  slug: string,
): Promise<{ prototype: GalleryPrototype; source: string | null } | undefined> {
  const prototype = await getPrototype(slug);
  if (!prototype) return undefined;
  try {
    return { prototype, source: fs.readFileSync(path.join(prototypesDir(ROOT), prototype.slug, DOC_FILE), "utf8") };
  } catch {
    return { prototype, source: null };
  }
}

/**
 * A prototype with the text of its RECORD.md, for signed-in visitors only:
 * getPrototype checks access. A record is never public. Read by the slug
 * discovery found, like the documentation.
 */
export async function getPrototypeRecord(
  slug: string,
): Promise<{ prototype: GalleryPrototype; source: string | null } | undefined> {
  const prototype = await getPrototype(slug);
  return prototype ? { prototype, source: readRecord(prototype.slug) } : undefined;
}

/**
 * Whether a thumbnail may be served without a session: only for prototypes
 * that are public right now.
 */
export function isPublicPrototype(slug: string): boolean {
  return readPrototypes().some((p) => p.slug === slug && p.public === true);
}

/**
 * The check every generated /p/<slug> page makes for itself, on each request:
 * anything that isn't public right now is a 404, even if its route exists.
 */
export function requirePublicPrototype(slug: string): Prototype {
  const prototype = readPrototypes().find((p) => p.slug === slug);
  if (prototype?.public !== true) notFound();
  return prototype;
}
