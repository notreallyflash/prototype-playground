// Prototype records and the one lifecycle (C-40): every prototype's RECORD.md
// as a page, its stage on its gallery card, and the same stage words on a
// project's page. Called by check-ui.mjs; `--only records` runs it alone.
import { STAGES, STAGE_MEANING } from "../../lib/lifecycle.mjs";
import { RECORD_SECTIONS } from "../../lib/records.mjs";
import { PLANS } from "./review-checks.mjs";

/** Where each project under More projects stands (components/gallery/more-projects/projects.ts). */
const PROJECT_STAGES = { loop: "Working prototype", launchpad: "In development", pebble: "In development", ecodrop: "Concept", veridian: "Research" };
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const SIZES = [
  ["1280px", { width: 1280, height: 800 }],
  ["375px", { width: 375, height: 740 }],
  ["320px", { width: 320, height: 568 }],
];
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const small = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("main a, main button")]
      .filter((el) => el.getClientRects().length > 0 && !el.closest("[data-prose]"))
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ el, box }) => `${el.textContent.trim().slice(0, 30)} ${Math.round(box.width)}x${Math.round(box.height)}`),
  );

/** @param {{ check: Function, withPage: Function, slugs: string[] }} tools */
export async function recordChecks(browser, url, { check, withPage, slugs }) {
  const plans = PLANS.filter(([slug]) => slugs.includes(slug));
  if (plans.length === 0) return;

  // Signed out, nothing says which prototypes have a record.
  await withPage(browser, { signedOut: true }, async (page) => {
    const places = [];
    for (const slug of [plans[0][0], "no-such-prototype", "pebble"]) {
      const response = await page.goto(`${url}/record/${slug}`);
      places.push(`${response.status()} ${new URL(page.url()).pathname}`);
    }
    check("records: signed out, every record address leads to the sign-in page alike", places.every((p) => p === "200 /login"), places.join(", "));
    check("records: signed out, the page holds nothing of a record", !/Requested by|Success test|Iterations|Working prototype/.test(await page.content()));
  });
  await withPage(browser, {}, async (page) => {
    const statuses = [];
    for (const slug of [...Object.keys(PROJECT_STAGES), "no-such-prototype", "..%2f..%2fpackage", "motion-tuner%2f..%2f..%2f..%2fREADME"]) statuses.push((await page.goto(`${url}/record/${slug}`)).status());
    check("records: a project, an unknown slug and a made-up path have no record page", statuses.every((s) => s === 404), statuses.join());
  });

  // Each record, as a page.
  for (const [slug, title, tasks] of plans) {
    for (const [size, viewport] of slug === plans[0][0] ? SIZES : SIZES.slice(0, 2)) {
      await withPage(browser, { viewport, hasTouch: viewport.width < 1024, reducedMotion: "reduce" }, async (page, errors) => {
        const response = await page.goto(`${url}/record/${slug}`, { waitUntil: "networkidle" });
        const say = (text) => `records ${slug} ${size}: ${text}`;
        check(say("the page opens, titled by the prototype, private and not stored"), response.status() === 200 && (await page.locator("h1").allInnerTexts()).join() === title && /no-store/.test(response.headers()["cache-control"] ?? ""), `${response.status()} ${response.headers()["cache-control"]}`);
        const sections = await page.locator("main h2").allInnerTexts();
        check(say("the ten sections, in the one order, each once"), sections.join("|") === RECORD_SECTIONS.join("|"), sections.join(", "));
        const panel = page.locator("[data-record-stage]");
        const stage = await panel.getAttribute("data-record-stage");
        const steps = await panel.locator("li").evaluateAll((all) => all.map((li) => ({ name: li.textContent.replace(/^\d+/, "").replace(/ \(this prototype's stage\)$/, "").trim(), current: li.getAttribute("aria-current") })));
        check(say("the stage is one of the five, marked once on the strip, with the lifecycle's own meaning"), STAGES.includes(stage) && steps.map((s) => s.name).join("|") === STAGES.join("|") && steps.filter((s) => s.current === "step").map((s) => s.name).join() === stage && (await panel.innerText()).includes(STAGE_MEANING[stage]), JSON.stringify({ stage, steps }));
        check(say("it is a working prototype, and nothing on the page calls it deployed or approved"), stage === "Working prototype" && !/\b(is|was|been) (deployed|approved)\b|production-ready/i.test((await page.locator("main").innerText()).replace(/not deployed|is not deployed/gi, "")));
        const text = await page.locator("main").innerText();
        check(say("it names the review plan's size, and says findings arrive by hand"), text.includes(`${WORDS[tasks]} tasks`) && /Findings reach this record by hand/.test(text) && /not a verified defect/.test(text), WORDS[tasks]);
        {
          // A prototype built today has one entry; none may be undated.
          const entries = await page.locator("main h3").allInnerTexts();
          check(say("iterations are dated"), entries.length >= 1 && entries.every((h) => /^\d{4}-\d{2}-\d{2} \S/.test(h)), entries.join(" | "));
        }
        const nav = page.getByRole("navigation", { name: `About ${title}` });
        const links = await nav.getByRole("link").evaluateAll((all) => all.map((a) => `${a.textContent.trim()} ${new URL(a.href).pathname} ${a.getAttribute("aria-current") ?? ""}`.trim()));
        check(say("How it works and Record sit side by side, with Record marked as this page"), links.join(" | ") === `How it works /how-it-works/${slug} | Record /record/${slug} page`, links.join(" | "));
        check(say("no horizontal overflow, and every link is at least 44px"), (await overflow(page)) <= 0 && (await small(page)).length === 0, `${await overflow(page)} ${(await small(page)).join(", ")}`);
        check(say("no page or console error"), errors.length === 0, errors.join(" | "));
      });
    }
  }

  // From the documentation to the record and back, by keyboard; and from a finished review.
  const [slug, title] = plans[0];
  await withPage(browser, { viewport: SIZES[0][1], reducedMotion: "reduce" }, async (page) => {
    await page.goto(`${url}/how-it-works/${slug}`, { waitUntil: "networkidle" });
    const nav = page.getByRole("navigation", { name: `About ${title}` });
    check("records: the documentation page marks How it works as this page", (await nav.getByRole("link", { name: "How it works" }).getAttribute("aria-current")) === "page" && (await nav.getByRole("link", { name: "Record" }).getAttribute("aria-current")) === null);
    await nav.getByRole("link", { name: "Record" }).focus();
    const outlined = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2; });
    await page.keyboard.press("Enter");
    await page.waitForURL(`**/record/${slug}`);
    check("records: Record is reached from the documentation by keyboard, with a visible focus outline", outlined && (await page.locator("[data-record-stage]").count()) === 1);
    await page.getByRole("link", { name: `Back to ${title}` }).click();
    await page.waitForURL(`**/prototypes/${slug}`);
    check("records: the record's header leads back to the prototype", true);

    await page.goto(`${url}/review/${slug}`, { waitUntil: "networkidle" });
    await page.getByLabel("Review title").fill("For the record");
    await page.getByRole("button", { name: "Start review" }).click();
    await page.getByRole("button", { name: "Finish review" }).click();
    await page.getByText("Review summary", { exact: true }).waitFor();
    const next = page.locator("[data-summary-next]");
    const words = await next.innerText();
    check("records: a finished review says findings reach the record by hand, and never change the stage", /Nothing here reaches/.test(words) && /does not change the prototype's stage/.test(words) && (await next.getByRole("link").getAttribute("href")) === `/record/${slug}`, words);
    const before = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("trail:")).sort().join());
    await next.getByRole("link").click();
    await page.waitForURL(`**/record/${slug}`);
    const after = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("trail:")).sort().join());
    check("records: reading the record stores nothing and leaves the review where it was", before === after && before.includes(`trail:review:${slug}`), `${before} -> ${after}`);
    await page.evaluate((key) => localStorage.removeItem(key), `trail:review:${slug}`);
  });

  // The gallery: every card says its stage in the same way, and the two kinds agree on the words.
  for (const [size, viewport] of SIZES) {
    await withPage(browser, { viewport, hasTouch: viewport.width < 1024, reducedMotion: "reduce" }, async (page) => {
      await page.goto(url, { waitUntil: "networkidle" });
      const cards = await page.locator("main [data-stage]").evaluateAll((marks) =>
        marks.map((mark) => {
          const card = mark.closest("a, article");
          const link = card.matches("a") ? card : card.querySelector("a");
          const box = mark.getBoundingClientRect();
          const inside = card.getBoundingClientRect();
          return { path: new URL(link.href).pathname, stage: mark.dataset.stage, said: mark.textContent.trim(), steps: mark.querySelectorAll("[aria-hidden] > span").length, fits: box.left >= inside.left && box.right <= inside.right + 0.5, overCover: Boolean(mark.closest(".aspect-\\[16\\/10\\]")), described: card.matches("a") ? (card.getAttribute("aria-describedby") ?? "").split(" ").includes(mark.parentElement.id) : true };
        }),
      );
      const prototypes = cards.filter((c) => c.path.startsWith("/prototypes/"));
      const projects = cards.filter((c) => c.path.startsWith("/projects/"));
      check(`records gallery ${size}: every prototype card says "Working prototype", and none says Deployed`, prototypes.length === slugs.length && prototypes.every((c) => c.stage === "Working prototype" && c.said === "Stage: Working prototype") && cards.every((c) => c.stage !== "Deployed"), JSON.stringify(prototypes.map((c) => `${c.path} ${c.said}`)));
      check(`records gallery ${size}: every project card says its own stage, from the same five`, projects.length === 5 && projects.every((c) => PROJECT_STAGES[c.path.split("/").pop()] === c.stage && STAGES.includes(c.stage)), JSON.stringify(projects.map((c) => `${c.path} ${c.stage}`)));
      check(`records gallery ${size}: the stage is five steps and a word, inside the card and off the cover`, cards.every((c) => c.steps === 5 && c.fits && !c.overCover), JSON.stringify(cards.filter((c) => c.steps !== 5 || !c.fits || c.overCover)));
      check(`records gallery ${size}: a prototype card's description includes its stage, for screen readers`, prototypes.every((c) => c.described));
      check(`records gallery ${size}: no horizontal overflow`, (await overflow(page)) <= 0, String(await overflow(page)));
    });
  }
  await withPage(browser, { viewport: SIZES[0][1] }, async (page) => {
    const said = {};
    for (const [project, stage] of Object.entries(PROJECT_STAGES)) {
      await page.goto(`${url}/projects/${project}`, { waitUntil: "networkidle" });
      said[project] = (await page.locator("main").innerText()).includes(`${stage}. ${STAGE_MEANING[stage]}`);
    }
    check("records: a project's page explains its stage in the same words as a prototype's record", Object.values(said).every(Boolean), JSON.stringify(said));
  });
}
