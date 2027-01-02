// Makes docs/showcase/index.html: a public, read-only page about Trail for
// the owner's portfolio. Run by hand after a production build:
//
//   npm run build && node docs/showcase/make.mjs
//
// It starts a throwaway gated server on this computer, signs in with that
// server's own session, copies each cover's drawing out of the gallery and
// stops the server. Everything on the page comes from here: metadata.json,
// each RECORD.md's stage, and the facts below, which are copied from
// components/gallery/more-projects/projects.ts. It reads no review, no
// record's text, no decision and no roadmap, and it publishes nothing.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { STAGES } from "../../lib/lifecycle.mjs";
import { discoverPrototypes } from "../../lib/prototype-discovery.mjs";
import { RECORD_FILE, recordStage } from "../../lib/records.mjs";
import { startGatedServer } from "../../scripts/lib/server.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const PORT = Number(process.env.SHOWCASE_PORT ?? 3133);
const TOKENS = ["--g", "--p1", "--p2", "--ink", "--x", "--hi"];

/** What each prototype is built with, from its HOW_IT_WORKS.md. */
const BUILT_WITH = {
  stockroom: ["Next.js route handlers", "React", "TypeScript", "Optimistic locking", "Idempotent requests"],
  nightwire: ["React", "TypeScript", "View Transitions", "localStorage"],
  "meeting-room": ["React", "TypeScript", "Kuwait time and week", "localStorage"],
  "nightwire-tuner": ["React", "Design tokens", "CSS custom properties"],
  "motion-tuner": ["React", "SVG", "CSS easing", "Web Animations"],
  prism: ["React", "SVG", "Pure game logic with tests"],
};

/** The five projects outside Trail: copied from projects.ts, shortened, never added to. */
const PROJECTS = [
  { slug: "loop", name: "Loop", category: "Household", stage: "Working prototype", description: "Shows which food at home to use first, and keeps a record of what was used and what was thrown away.", exists: "A feature-complete MVP with eight screens, sign-in, and unit, database-access and end-to-end tests. Built with React and Supabase.", missing: "A deployment: it runs locally only." },
  { slug: "launchpad", name: "LaunchPad", category: "Careers", stage: "In development", description: "Reads a PDF resume and shows the skills it finds, the keywords it misses and what to improve.", exists: "A Python backend: PDF text extraction, sector estimation from keyword lists, and resume feedback with a simple keyword score.", missing: "An Android app, and anything saved to a database. The score is a heuristic, not a validated ATS score.", link: ["Backend on GitHub", "https://github.com/notreallyflash/LaunchPad"] },
  { slug: "pebble", name: "Pebble", category: "Personal and family finance", stage: "In development", description: "Keeps your own money private, and shares only chosen wallets and expenses with your family.", exists: "A product definition, approved low-fidelity flows, one round of user research (10 questionnaire responses), and backend foundations: sign-in and sessions.", missing: "An Android app and a hosted service." },
  { slug: "ecodrop", name: "EcoDrop", category: "Sustainability", stage: "Concept", description: "Guides someone through preparing a used phone before they sell, donate, repair or recycle it.", exists: "Desk research, product decisions for a first version, and a clickable design prototype of five handover routes.", missing: "Application code, and research with real users." },
  { slug: "veridian", name: "Veridian", category: "Health data", stage: "Research", description: "Explores how to match and check scattered clinical records without losing track of where each value came from.", exists: "A research question, a specification, a research protocol, and architecture and database-design documents.", missing: "Any application capability: none has been implemented." },
];

const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Each cover's drawing and its six colours in both themes, read from the gallery. */
async function readCovers() {
  const { server, url, cookie } = await startGatedServer({ root: ROOT, port: PORT });
  const browser = await chromium.launch();
  try {
    const covers = {};
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
      await context.addCookies([cookie]);
      const page = await context.newPage();
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(url, { waitUntil: "networkidle" });
      const found = await page.evaluate((tokens) =>
        [...document.querySelectorAll("svg[data-cover]")].map((svg) => ({
          id: svg.getAttribute("data-cover"),
          inner: svg.innerHTML,
          colours: Object.fromEntries(tokens.map((token) => [token, getComputedStyle(svg).getPropertyValue(token).trim()])),
        })), TOKENS);
      for (const { id, inner, colours } of found) covers[id] = { ...(covers[id] ?? {}), inner, [theme]: colours };
      await context.close();
    }
    return covers;
  } finally {
    await browser.close();
    server.kill();
  }
}

const stageMark = (stage) => {
  const at = STAGES.indexOf(stage);
  return `<p class="stage"><span class="steps" aria-hidden="true">${STAGES.map((_, i) => `<i${i <= at ? ' class="on"' : ""}></i>`).join("")}</span><span class="sr">Stage: </span>${esc(stage)}</p>`;
};
const cover = (id) => `<svg class="cover c-${id}" viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">__COVER_${id}__</svg>`;

async function main() {
  const { prototypes, errors } = discoverPrototypes(ROOT);
  if (errors.length) throw new Error(errors.join("\n"));
  const shown = prototypes.filter((p) => !p.metadata.hidden).sort((a, b) => Date.parse(a.metadata.createdAt) - Date.parse(b.metadata.createdAt));
  const covers = await readCovers();
  const ids = [...shown.map((p) => p.slug), ...PROJECTS.map((p) => p.slug)];
  for (const id of ids) if (!covers[id]?.inner || !covers[id].light || !covers[id].dark) throw new Error(`No cover found in the gallery for ${id}`);

  fs.mkdirSync(path.join(HERE, "shots"), { recursive: true });
  const cards = shown.map((p) => {
    const stage = recordStage(fs.readFileSync(path.join(ROOT, "app/prototypes", p.slug, RECORD_FILE), "utf8"));
    if (!stage) throw new Error(`${p.slug}: its record has no stage`);
    const shot = `${p.slug}-dark.webp`;
    const hasShot = fs.existsSync(path.join(ROOT, "thumbnails", shot));
    if (hasShot) fs.copyFileSync(path.join(ROOT, "thumbnails", shot), path.join(HERE, "shots", shot));
    return `<article class="card">
      <div class="plate">${cover(p.slug)}</div>
      <div class="body">
        ${stageMark(stage)}
        <h3>${esc(p.metadata.title)}</h3>
        <p>${esc(p.metadata.description)}</p>
        <ul class="tags">${(BUILT_WITH[p.slug] ?? []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        ${hasShot ? `<details><summary>Screenshot</summary><img src="shots/${shot}" alt="Screenshot of ${esc(p.metadata.title)} as it runs in Trail." loading="lazy" width="1200" height="750"></details>` : ""}
      </div>
    </article>`;
  });
  const projects = PROJECTS.map((p) => `<article class="card">
      <div class="plate">${cover(p.slug)}</div>
      <div class="body">
        ${stageMark(p.stage)}
        <p class="note">${esc(p.category)}</p>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.description)}</p>
        <dl><dt>Exists</dt><dd>${esc(p.exists)}</dd><dt>Not built yet</dt><dd>${esc(p.missing)}</dd></dl>
        ${p.link ? `<p><a href="${esc(p.link[1])}" rel="noopener noreferrer">${esc(p.link[0])}</a></p>` : ""}
      </div>
    </article>`);

  const colours = (theme) => ids.map((id) => `.c-${id}{${TOKENS.map((t) => `${t}:${covers[id][theme][t]}`).join(";")}}`).join("\n");
  let html = fs.readFileSync(path.join(HERE, "template.html"), "utf8")
    .replace("/*COVERS_LIGHT*/", () => colours("light"))
    .replace("/*COVERS_DARK*/", () => colours("dark"))
    .replace("<!--PROTOTYPES-->", () => cards.join("\n"))
    .replace("<!--PROJECTS-->", () => projects.join("\n"))
    .replaceAll("__COUNT__", () => String(shown.length));
  for (const id of ids) html = html.replaceAll(`__COVER_${id}__`, () => `<rect width="640" height="400" fill="var(--g)"/>${covers[id].inner}`);
  fs.writeFileSync(path.join(HERE, "index.html"), html);
  console.log(`docs/showcase/index.html: ${shown.length} prototypes, ${PROJECTS.length} projects, ${(html.length / 1024).toFixed(0)} KB`);
}

await main();
