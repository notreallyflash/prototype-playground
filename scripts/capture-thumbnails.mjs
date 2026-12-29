#!/usr/bin/env node
// Captures a light and a dark thumbnail per prototype from a production build.
//
//   npm run thumbnails                       all prototypes
//   npm run thumbnails -- motion-tuner       one
//   npm run thumbnails -- a b c              several
//   npm run thumbnails -- --missing          only those without both images
//   npm run thumbnails -- --no-build         reuse the existing .next build
//   npm run thumbnails -- --only a,b         several, comma-separated
//   npm run thumbnails -- --port 3100
//
// Output: thumbnails/<slug>-light.webp and <slug>-dark.webp, served by
// app/thumbnails/[file]/route.ts (never from public/). The server runs with
// the access gate on and a throwaway session.
// Elements marked `data-thumbnail-hide` (the site header, mobile control
// bars) are hidden. Reduced motion is emulated so animated prototypes settle.
// A prototype that loads its data marks the loading part aria-busy="true";
// the capture waits for that to clear.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import {
  ROOT,
  THEMES,
  THUMBNAILS_DIR,
  discover,
  failOnDiscoveryErrors,
  parseArgs,
  thumbnailPaths,
} from "./lib/prototypes.mjs";
import { startGatedServer } from "./lib/server.mjs";
import { shotFor } from "./lib/thumbnail-shots.mjs";

/** Every image, whatever size its page was shown at: sharp on a card on a phone or a large screen. */
const OUTPUT_WIDTH = 1280;
const SETTLE_MS = 1000;

function readOptions(argv) {
  const args = parseArgs(argv, { flags: ["missing", "no-build"], options: ["only", "port"] });
  const slugs = [
    ...args.positional,
    ...(args.options.only ?? []).flatMap((list) => list.split(",")),
  ].map((s) => s.trim()).filter(Boolean);

  const portText = args.options.port?.at(-1) ?? "3100";
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`--port must be a whole number from 1 to 65535 (got "${portText}")`);
  }
  return {
    slugs,
    missing: args.flags.has("missing"),
    build: !args.flags.has("no-build"),
    port,
  };
}

function selectSlugs(opts) {
  const { prototypes, errors } = discover();
  failOnDiscoveryErrors(errors);
  const all = prototypes.map((p) => p.slug);
  const unknown = opts.slugs.filter((s) => !all.includes(s));
  if (unknown.length > 0) throw new Error(`Unknown prototype(s): ${unknown.join(", ")}`);

  const selected = opts.slugs.length > 0 ? [...new Set(opts.slugs)] : all;
  if (!opts.missing) return selected;
  return selected.filter((slug) =>
    Object.values(thumbnailPaths(slug)).some((file) => !fs.existsSync(file)),
  );
}

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");

function build() {
  console.log("Building for production…");
  const result = spawnSync(process.execPath, [nextBin, "build"], { cwd: ROOT, stdio: "inherit" });
  if (result.status !== 0) throw new Error("next build failed");
}


async function capture(browser, baseUrl, slug, cookie) {
  const shot = shotFor(slug);
  for (const theme of THEMES) {
    const context = await browser.newContext({
      viewport: { width: shot.width, height: Math.round(shot.width / 1.6) },
      deviceScaleFactor: OUTPUT_WIDTH / shot.width,
      colorScheme: theme,
      reducedMotion: "reduce",
    });
    await context.addCookies([cookie]);
    // next-themes reads this key; the theme is set before first paint.
    await context.addInitScript((t) => {
      try {
        window.localStorage.setItem("theme", t);
      } catch {}
    }, theme);
    const page = await context.newPage();
    const res = await page.goto(`${baseUrl}/prototypes/${slug}`, { waitUntil: "networkidle" });
    if (!res || !res.ok()) throw new Error(`${slug}: HTTP ${res?.status()}`);
    await page.addStyleTag({ content: "[data-thumbnail-hide]{display:none!important}:root{--trail-header:0px!important}" });
    await page.waitForTimeout(SETTLE_MS);
    await page
      // Anywhere, hidden too: streamed content waits in a hidden div outside <main> before it is moved in.
      .waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 10_000 })
      .catch(() => {
        throw new Error(`${slug} (${theme}): still loading (aria-busy) after 10 s`);
      });
    await shot.prepare?.(page);
    const file = thumbnailPaths(slug)[theme];
    await page.screenshot({ path: file, type: "webp", quality: 80 });
    await context.close();
    console.log(`  ✓ ${slug} (${theme}) → ${file.slice(ROOT.length + 1)}`);
  }
}

async function main() {
  const opts = readOptions(process.argv.slice(2));
  const slugs = selectSlugs(opts);
  if (slugs.length === 0) {
    console.log("Nothing to capture.");
    return;
  }
  fs.mkdirSync(THUMBNAILS_DIR, { recursive: true });
  if (opts.build) build();

  const { server, url, cookie } = await startGatedServer({ root: ROOT, port: opts.port });
  const browser = await chromium.launch();
  let failed = 0;
  try {
    console.log(`Capturing ${slugs.length} prototype(s)…`);
    for (const slug of slugs) {
      try {
        await capture(browser, url, slug, cookie);
      } catch (error) {
        failed++;
        console.error(`  ✗ ${slug}: ${error.message}`);
      }
    }
  } finally {
    await browser.close();
    server.kill();
  }
  console.log("Check the images before committing: a stale thumbnail is worse than none.");
  if (failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
