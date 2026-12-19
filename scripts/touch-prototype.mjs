#!/usr/bin/env node
// Bumps updatedAt to the current ISO timestamp.
//   npm run touch -- motion-tuner [other-slug ...]
import fs from "node:fs";
import { discover, failOnDiscoveryErrors, metadataPath, parseArgs } from "./lib/prototypes.mjs";

let slugs;
try {
  slugs = parseArgs(process.argv.slice(2)).positional;
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
if (slugs.length === 0) {
  console.error("Usage: npm run touch -- <slug> [slug ...]");
  process.exit(1);
}

const { prototypes, errors } = discover();
failOnDiscoveryErrors(errors);

const bySlug = new Map(prototypes.map((p) => [p.slug, p.metadata]));
const unknown = slugs.filter((s) => !bySlug.has(s));
if (unknown.length > 0) {
  console.error(`Unknown prototype(s): ${unknown.join(", ")}`);
  process.exit(1);
}

const now = new Date().toISOString();
for (const slug of slugs) {
  // Key order is preserved; only updatedAt changes.
  const metadata = { ...bySlug.get(slug), updatedAt: now };
  fs.writeFileSync(metadataPath(slug), JSON.stringify(metadata, null, 2) + "\n");
  console.log(`✓ ${slug}: updatedAt = ${now}`);
}
