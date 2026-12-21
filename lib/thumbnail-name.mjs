// Thumbnail file names. No imports, so proxy.ts can use it without pulling
// discovery (and every metadata.json) into its bundle. Types: thumbnail-name.d.mts.

/** e.g. "motion-tuner-dark.webp" */
export function thumbnailFileName(slug, theme) {
  return `${slug}-${theme}.webp`;
}

/** "motion-tuner-dark.webp" → { slug: "motion-tuner", theme: "dark" }, else null. */
export function parseThumbnailFile(name) {
  const match = /^([a-z0-9]+(?:-[a-z0-9]+)*)-(light|dark)\.webp$/.exec(name);
  return match ? { slug: match[1], theme: match[2] } : null;
}
