// The rules for generated public routes: which /p/<slug> pages must exist,
// and exactly what each contains. Used by scripts/generate-public-routes.mjs
// and by the production build. Types: public-routes.d.mts.
//
// Each public prototype gets its own route file. One shared dynamic route
// would put every prototype's code, private ones included, in the files a
// public page loads (docs/ACCESS_ARCHITECTURE.md, Experiment A).
import fs from "node:fs";
import path from "node:path";
import { discoverPrototypes, prototypesDir } from "./prototype-discovery.mjs";

/** First line of every generated file. Files without it are never touched. */
export const GENERATED_MARKER =
  "// GENERATED from metadata.json by `npm run routes`. Do not edit.";

export function publicRoutesDir(root) {
  return path.join(root, "app", "p");
}

/** The route file for one public prototype. `slug` must already be validated. */
export function routeSource(slug) {
  return `${GENERATED_MARKER}
import type { Metadata } from "next";
import Prototype from "@/app/prototypes/${slug}/prototype";
import { requirePublicPrototype } from "@/lib/prototypes";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const { title, description } = requirePublicPrototype("${slug}");
  return { title, description };
}

export default function PublicPrototypePage() {
  requirePublicPrototype("${slug}");
  return <Prototype />;
}
`;
}

const readText = (file) => fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");

/**
 * What is in app/p now. Anything that isn't a folder holding exactly one
 * generated page.tsx is an error, so hand-written files are never deleted
 * and nobody can add a shared `[slug]` route there.
 */
function readExisting(dir) {
  const existing = new Map();
  const errors = [];
  if (!fs.existsSync(dir)) return { existing, errors };
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const where = `app/p/${entry.name}`;
    if (!entry.isDirectory()) {
      errors.push(`${where}: not a generated route; app/p holds only generated files`);
      continue;
    }
    const contents = fs.readdirSync(path.join(dir, entry.name), { withFileTypes: true });
    const other = contents.filter((file) => file.name !== "page.tsx" || !file.isFile());
    if (other.length > 0) {
      errors.push(...other.map((file) => `${where}/${file.name}: not a generated file; app/p holds only generated files`));
      continue;
    }
    // An empty folder is left over from an interrupted run: no source, so stale.
    const source = contents.length === 0 ? null : readText(path.join(dir, entry.name, "page.tsx"));
    if (source !== null && !source.startsWith(GENERATED_MARKER)) {
      errors.push(`${where}/page.tsx: not generated, so it won't be replaced; move or delete it yourself`);
      continue;
    }
    existing.set(entry.name, source);
  }
  return { existing, errors };
}

/**
 * Compares app/p with the metadata. Reads only. With any error, callers must
 * change nothing.
 *
 * @param {string} root  repository root
 */
export function planPublicRoutes(root) {
  const { prototypes, errors: discoveryErrors } = discoverPrototypes(root);
  const errors = [...discoveryErrors];
  for (const { slug } of prototypes) {
    if (!fs.existsSync(path.join(prototypesDir(root), slug, "prototype.tsx"))) {
      errors.push(`app/prototypes/${slug}: missing prototype.tsx, the standard entry point`);
    }
  }
  const { existing, errors: existingErrors } = readExisting(publicRoutesDir(root));
  errors.push(...existingErrors);

  const slugs = prototypes.filter((p) => p.metadata.public === true).map((p) => p.slug);
  return {
    slugs,
    write: slugs.filter((slug) => existing.get(slug) !== routeSource(slug)),
    remove: [...existing.keys()].filter((name) => !slugs.includes(name)).sort(),
    errors,
  };
}

/** Makes app/p match the metadata, or throws before changing anything. */
export function generatePublicRoutes(root) {
  const plan = planPublicRoutes(root);
  if (plan.errors.length > 0) throw new Error(formatProblems("Public routes not generated", plan.errors));

  const dir = publicRoutesDir(root);
  for (const name of plan.remove) {
    // Only the one file that was checked, then the folder if it is now empty.
    fs.rmSync(path.join(dir, name, "page.tsx"), { force: true });
    fs.rmdirSync(path.join(dir, name));
  }
  for (const slug of plan.write) {
    fs.mkdirSync(path.join(dir, slug), { recursive: true });
    fs.writeFileSync(path.join(dir, slug, "page.tsx"), routeSource(slug));
  }
  if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
  return plan;
}

/** Throws unless app/p matches the metadata exactly. Changes nothing. */
export function assertPublicRoutesCurrent(root) {
  const { slugs, write, remove, errors } = planPublicRoutes(root);
  const problems = [
    ...errors,
    ...write.map((slug) => `app/p/${slug}: missing or out of date (run: npm run routes)`),
    ...remove.map((name) => `app/p/${name}: stale, not a public prototype (run: npm run routes)`),
  ];
  if (problems.length > 0) throw new Error(formatProblems("Public routes check failed", problems));
  return slugs;
}

function formatProblems(title, problems) {
  return `${title}:\n${problems.map((p) => `  ✗ ${p}`).join("\n")}`;
}
