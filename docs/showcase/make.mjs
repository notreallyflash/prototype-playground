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

/**
 * What a visitor is told about each prototype, written for this page from its
 * HOW_IT_WORKS.md. Not its record: a record is private and is never read here
 * beyond its stage line.
 */
const FACTS = {
  stockroom: {
    tech: ["Next.js route handlers", "React", "TypeScript"],
    built: ["Stock levels worked out from recorded movements: deliveries, shipments, corrections and stocktakes.", "A first screen that lists what is out or running low, most urgent first.", "Saving that stays correct when two people change the same product, or a request is sent twice."],
    limits: "Made-up products, shared by everyone signed in and reset when the server restarts. No durable storage, import or export.",
  },
  nightwire: {
    tech: ["React", "TypeScript", "View Transitions"],
    built: ["A task typed in one line, with its day, priority and project read from the words.", "Overdue work first, the week's load beside the list, and moving a task by dropping it on a day.", "Search, undo and a short first-visit guide."],
    limits: "Tasks live in one browser. No accounts, syncing or reminders.",
  },
  "meeting-room": {
    tech: ["React", "TypeScript"],
    built: ["Every room's day side by side, and one room's week.", "Booking a free half hour, a confirmation, and finding or cancelling a booking.", "A phone layout that lists free times as buttons."],
    limits: "The booking screens of Atrium, a separate application with its own backend, copied here on invented data in one browser. It is not connected to that application: no sign-in, admin area, calendar or email, and no real room is booked.",
  },
  "nightwire-tuner": {
    tech: ["React", "TypeScript", "CSS custom properties"],
    built: ["A live preview of Nightwire's components: press one and change its shape, text, colour, spacing and border.", "A change applied to every component of a kind, to one variant, or to one element.", "Presets, saved looks, undo, and the result as CSS."],
    limits: "A look cannot be shared with another browser except as exported CSS.",
  },
  "motion-tuner": {
    tech: ["React", "TypeScript", "SVG", "CSS easing"],
    built: ["A curve editor worked by dragging, by arrow keys or by typing the values.", "A card that moves with the curve, and two curves side by side to compare.", "Saved curves, and the code for a curve, ready to copy."],
    limits: "Easing curves only: no spring controls.",
  },
  prism: {
    tech: ["React", "TypeScript", "SVG"],
    built: ["Five handmade puzzles, played by mouse, touch or keyboard.", "A unit test that tries every position of every puzzle, so each is proven to have exactly one solution.", "A sentence under the board that says where the beam ends, and progress kept in the browser."],
    limits: "Five puzzles and no more. No timer, sound or shared scores, on purpose.",
  },
};

/**
 * The five projects outside Trail. Every fact is copied from
 * components/gallery/more-projects/projects.ts, which copies each project's
 * own documents; nothing is added. A picture is one that already existed
 * there, and says what it is.
 */
const PROJECTS = [
  {
    slug: "loop", name: "Loop", category: "Household", stage: "Working prototype",
    description: "Shows which food at home to use first, and keeps a record of what was used and what was thrown away.",
    tech: ["React", "Supabase"],
    picture: { file: "loop.webp", kind: "Screenshot", alt: "Loop's Today screen on a phone: eight items need attention, with the most urgent listed first.", width: 394, height: 721 },
    exists: ["A feature-complete MVP with eight screens: Today, Inventory, Add and edit item, Item details, Shopping list, Reminders, Insights and Account.", "Sign-in with email and password, with each household's data kept apart from every other's.", "Unit tests, database-access tests and end-to-end tests."],
    missing: ["A deployment: it runs locally only.", "Sharing a household between people: it is not part of the MVP."],
  },
  {
    slug: "launchpad", name: "LaunchPad", category: "Careers", stage: "In development",
    description: "Reads a PDF resume and shows the skills it finds, the keywords it misses and what to improve.",
    tech: ["Python", "FastAPI", "PyMuPDF", "Kotlin"],
    picture: { file: "launchpad.webp", kind: "Mock-up", alt: "Mock-up of LaunchPad's phone app: a resume's score above the skills found in it.", note: "A design mock-up, not a screenshot of a running app. The 28% in the picture is part of the design, not the result of a real resume." },
    exists: ["A backend prototype in Python: a PDF resume is uploaded and its text extracted.", "Sector estimation by counting matches against keyword lists, for Developer, Marketing and Finance roles.", "Resume feedback: matched skills, missing keywords, a score and a short suggestion. The score is a simple keyword count, not a validated ATS score.", "Interview-preparation and cover-letter routes. They fill in templates; no AI model is called."],
    missing: ["Saving anything from the backend: a database client is set up, but nothing is stored or read.", "Interview or cover-letter content written by an AI model."],
    unverified: ["An Android client written in Kotlin. It is unpublished: its source is not in the public repository above, which holds the backend only. That source has sign-up and sign-in, a screen that sends a PDF resume to the backend and shows the score, the skills found and the keywords missing, a cover letter that can be saved as a PDF, and a list of saved applications kept on the phone. It was read for this page and has not been verified running. The picture below is a design mock-up, not a screenshot of the client."],
    link: ["Backend on GitHub", "https://github.com/notreallyflash/LaunchPad"],
  },
  {
    slug: "pebble", name: "Pebble", category: "Personal and family finance", stage: "In development",
    description: "Keeps your own money private, and shares only chosen wallets and expenses with your family. The backend is being built; the apps aren't yet.",
    tech: ["Python", "FastAPI", "PostgreSQL"],
    exists: ["A product definition, personas and user journeys.", "Low-fidelity flows, approved.", "One round of user research: a questionnaire with 10 responses, mostly from students.", "Backend foundations: a local database stack, a backend skeleton, sign-in and sessions."],
    missing: ["An Android app.", "A hosted service.", "Finished application tables: they are partly in progress.", "Registration and password reset: they await review."],
  },
  {
    slug: "ecodrop", name: "EcoDrop", category: "Sustainability", stage: "Concept",
    description: "Guides someone through preparing a used phone before they sell, donate, repair or recycle it.",
    tech: ["Figma"],
    exists: ["Desk research: the main research is done, with some questions open.", "Product decisions: the scope of the first version is decided.", "A clickable design prototype of five handover routes, for iPhone and Android. It is not yet accepted as finished."],
    missing: ["Application code: there is no app to install.", "Testing by hand, and research with real users. Neither has started.", "A chosen technology, launch market or business model."],
  },
  {
    slug: "veridian", name: "Veridian", category: "Health data", stage: "Research",
    description: "Explores how to match and check scattered clinical records without losing track of where each value came from.",
    tech: [],
    exists: ["A research question, a specification and a research protocol.", "Architecture and database-design documents."],
    missing: ["Any application capability: none has been implemented. It is not a medical system and is not for diagnosis or clinical decisions."],
  },
];

/**
 * The owner's own words, and nothing else: docs/showcase/owner.json, which
 * only the owner writes (owner.example.json shows its shape). Without it the
 * page says nothing about who did what, and links to nothing more.
 */
function readOwner() {
  const file = path.join(HERE, "owner.json");
  if (!fs.existsSync(file)) return { projects: {}, links: {} };
  const owner = JSON.parse(fs.readFileSync(file, "utf8"));
  if (owner.confirmedByOwner !== true) throw new Error("docs/showcase/owner.json: set confirmedByOwner to true once the owner has read every sentence in it");
  return { trail: owner.trail, projects: owner.projects ?? {}, links: owner.links ?? {} };
}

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
  const owner = readOwner();
  const list = (items) => `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;
  const tags = (items) => (items.length ? `<ul class="tags">${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "");
  const mine = (slug) => (owner.projects[slug] ? `<p class="mine"><span class="note">My part</span> ${esc(owner.projects[slug])}</p>` : "");
  const link = (pair) => (pair ? `<p><a href="${esc(pair[1])}" rel="noopener noreferrer">${esc(pair[0])}</a></p>` : "");

  const cards = shown.map((p) => {
    const stage = recordStage(fs.readFileSync(path.join(ROOT, "app/prototypes", p.slug, RECORD_FILE), "utf8"));
    if (!stage) throw new Error(`${p.slug}: its record has no stage`);
    const facts = FACTS[p.slug];
    if (!facts) throw new Error(`${p.slug}: say what it is built with and what it does in FACTS`);
    const shot = `${p.slug}-dark.webp`;
    const hasShot = fs.existsSync(path.join(ROOT, "thumbnails", shot));
    if (hasShot) fs.copyFileSync(path.join(ROOT, "thumbnails", shot), path.join(HERE, "shots", shot));
    return `<article class="card">
      <div class="plate">${cover(p.slug)}</div>
      <div class="body">
        ${stageMark(stage)}
        <h3>${esc(p.metadata.title)}</h3>
        <p>${esc(p.metadata.description)}</p>
        ${mine(p.slug)}
        ${tags(facts.tech)}
        <dl><dt>Built</dt><dd>${list(facts.built)}</dd><dt>Its limits</dt><dd>${esc(facts.limits)}</dd></dl>
        ${hasShot ? `<details><summary>Screenshot</summary><img src="shots/${shot}" alt="Screenshot of ${esc(p.metadata.title)} as it runs in Trail." loading="lazy" width="1280" height="800"></details>` : ""}
        ${link(owner.links[p.slug])}
      </div>
    </article>`;
  });
  const projects = PROJECTS.map((p) => {
    if (p.picture) fs.copyFileSync(path.join(ROOT, "components/gallery/more-projects", p.picture.file), path.join(HERE, "shots", p.picture.file));
    const size = p.picture?.width ? ` width="${p.picture.width}" height="${p.picture.height}"` : "";
    return `<article class="card">
      <div class="plate">${cover(p.slug)}</div>
      <div class="body">
        ${stageMark(p.stage)}
        <p class="note">${esc(p.category)}</p>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.description)}</p>
        ${mine(p.slug)}
        ${tags(p.tech)}
        <dl><dt>Exists</dt><dd>${list(p.exists)}</dd><dt>Not built yet</dt><dd>${list(p.missing)}</dd>${p.unverified ? `<dt>Not verified here</dt><dd>${list(p.unverified)}</dd>` : ""}</dl>
        ${p.picture ? `<details><summary>${p.picture.kind}</summary><img class="tall" src="shots/${p.picture.file}" alt="${esc(p.picture.alt)}" loading="lazy"${size}>${p.picture.note ? `<p class="note">${esc(p.picture.note)}</p>` : ""}</details>` : ""}
        ${link(owner.links[p.slug] ?? p.link)}
      </div>
    </article>`;
  });
  const about = owner.trail ? `<section aria-labelledby="mine"><div class="head"><h2 id="mine">My part in it</h2><p>${esc(owner.trail)}</p></div></section>` : "";

  const colours = (theme) => ids.map((id) => `.c-${id}{${TOKENS.map((t) => `${t}:${covers[id][theme][t]}`).join(";")}}`).join("\n");
  let html = fs.readFileSync(path.join(HERE, "template.html"), "utf8")
    .replace("/*COVERS_LIGHT*/", () => colours("light"))
    .replace("/*COVERS_DARK*/", () => colours("dark"))
    .replace("<!--PROTOTYPES-->", () => cards.join("\n"))
    .replace("<!--PROJECTS-->", () => projects.join("\n"))
    .replace("<!--OWNER-->", () => about)
    .replaceAll("__COUNT__", () => String(shown.length));
  for (const id of ids) html = html.replaceAll(`__COVER_${id}__`, () => `<rect width="640" height="400" fill="var(--g)"/>${covers[id].inner}`);
  fs.writeFileSync(path.join(HERE, "index.html"), html);
  console.log(owner.trail ? "With the owner's statements from owner.json." : "No owner.json: the page says nothing about who did what.");
  console.log(`docs/showcase/index.html: ${shown.length} prototypes, ${PROJECTS.length} projects, ${(html.length / 1024).toFixed(0)} KB`);
}

await main();
