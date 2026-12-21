// The build-time allowlist: which built browser files a signed-out visitor
// may load. Those are the files of the sign-in page, the 404 and error
// pages, and each public prototype's page, plus every file those files name.
// Everything else under /_next/ needs a session. Types: public-files.d.mts.
//
// Written by next.config.ts after compilation, into the build folder, and
// read by proxy.ts through allowlist.mjs. If the file is missing, signed-out visitors get no
// built files at all (fail closed).
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { discoverPrototypes } from "../prototype-discovery.mjs";
import { PUBLIC_FILES_NAME } from "./allowlist.mjs";

export { PUBLIC_FILES_NAME };

/** App routes a signed-out visitor can open. */
export function openRoutes(publicSlugs) {
  return ["/login/page", "/_not-found/page", "/_global-error/page", ...publicSlugs.map((slug) => `/p/${slug}/page`)];
}

const REFERENCE = /static\/(?:chunks|media|css)\/[\w.~/-]+\.\w+/g;
const CSS_URL = /url\(\s*(['"]?)([^'")\s]+)\1\s*\)/g;

function readClientManifest(distDir, route) {
  const file = path.join(distDir, "server", "app", `${route}_client-reference-manifest.js`);
  if (!fs.existsSync(file)) return null;
  const context = vm.createContext({});
  // The manifest is the build's own output, a few assignments. The timeout
  // only stops a hang; 1 s was too short on a loaded machine (the build then
  // failed, closed).
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file, timeout: 30_000 });
  return context.__RSC_MANIFEST?.[route] ?? null;
}

/**
 * @returns {{ files: string[], publicSlugs: string[], missingRoutes: string[] }}
 *   `files` are URL paths such as "/_next/static/chunks/abc.js".
 */
export function computePublicFiles({ distDir, projectDir }) {
  const { prototypes, errors } = discoverPrototypes(projectDir);
  if (errors.length > 0) throw new Error(`Invalid prototypes:\n- ${errors.join("\n- ")}`);
  const publicSlugs = prototypes.filter((p) => p.metadata.public === true).map((p) => p.slug).sort();

  const start = new Set();
  const buildManifest = JSON.parse(fs.readFileSync(path.join(distDir, "build-manifest.json"), "utf8"));
  for (const file of [...(buildManifest.rootMainFiles ?? []), ...(buildManifest.polyfillFiles ?? [])]) start.add(file);

  const missingRoutes = [];
  for (const route of openRoutes(publicSlugs)) {
    const manifest = readClientManifest(distDir, route);
    if (!manifest) {
      missingRoutes.push(route);
      continue;
    }
    for (const files of Object.values(manifest.entryJSFiles ?? {})) for (const file of files) start.add(file);
    for (const files of Object.values(manifest.entryCSSFiles ?? {})) for (const { path: file } of files) start.add(file);
    for (const { chunks } of Object.values(manifest.clientModules ?? {})) {
      for (const chunk of chunks) start.add(chunk.replace(/^\/_next\//, ""));
    }
  }

  // Follow every file those files name: lazy chunks, CSS, fonts, images.
  const seen = new Set();
  const queue = [...start];
  while (queue.length > 0) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    const full = path.join(distDir, file);
    if (!full.startsWith(path.join(distDir, "static")) || !fs.existsSync(full)) continue;
    seen.add(file);
    if (/\.(js|css)$/.test(file)) {
      const text = fs.readFileSync(full, "utf8");
      for (const [reference] of text.matchAll(REFERENCE)) queue.push(reference);
      // CSS names fonts and images relative to itself: url(../media/x.woff2).
      if (file.endsWith(".css")) {
        for (const [, , reference] of text.matchAll(CSS_URL)) {
          if (/^(data:|https?:|\/\/|#)/.test(reference)) continue;
          const resolved = reference.startsWith("/_next/")
            ? reference.slice(7)
            : path.posix.join(path.posix.dirname(file.replaceAll("\\", "/")), reference);
          queue.push(resolved.split(/[?#]/)[0]);
        }
      }
    }
  }
  const files = [...seen].map((file) => `/_next/${file.replaceAll("\\", "/")}`).sort();
  return { files, publicSlugs, missingRoutes };
}

/** Called from next.config.ts. Fails the build if a required page is missing. */
export function writePublicFiles({ distDir, projectDir }) {
  const result = computePublicFiles({ distDir, projectDir });
  const required = result.missingRoutes.filter((route) => route === "/login/page" || route.startsWith("/p/"));
  if (required.length > 0) {
    throw new Error(`Access allowlist: no client manifest for ${required.join(", ")}`);
  }
  const { files, publicSlugs } = result;
  fs.writeFileSync(path.join(distDir, PUBLIC_FILES_NAME), JSON.stringify({ files, publicSlugs }, null, 2));
  return result;
}
