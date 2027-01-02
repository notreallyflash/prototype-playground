// The gallery as a visitor uses it: order, filters, coming back, themes, keyboard, and the other projects below it. Called by check-ui.mjs.
import { chooseTheme } from "./theme-checks.mjs";

/** @param {{ check: Function, withPage: Function, prototypes: { slug: string, metadata: { updatedAt: string, hidden: boolean, tags: string[] } }[] }} tools */
export async function galleryChecks(browser, url, { check, withPage, prototypes }) {
  const shown = prototypes.filter((p) => !p.metadata.hidden);
  const updated = new Map(shown.map((p) => [p.slug, Date.parse(p.metadata.updatedAt)]));
  const sections = (page) =>
    page.locator("main section:has(li a)").evaluateAll((all) => all.map((s) => ({ title: s.querySelector("h2")?.textContent, slugs: [...s.querySelectorAll("li a")].map((a) => a.getAttribute("href").split("/").pop()) })));
  const slugs = (page) => page.locator("main li a").evaluateAll((links) => links.map((a) => a.getAttribute("href").split("/").pop()));
  const search = (page) => page.getByRole("searchbox", { name: "Search prototypes" });
  const tag = (page, name) => page.getByRole("group", { name: "Filter by tag" }).getByRole("button", { name });

  await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const groups = await sections(page);
    const newestFirst = groups.every((g) => g.slugs.every((slug, i) => i === 0 || updated.get(g.slugs[i - 1]) >= updated.get(slug)));
    check("gallery: every prototype once, in a named section, newest update first, without hidden ones", newestFirst && groups.every((g) => g.title && g.slugs.length > 0) && groups.flatMap((g) => g.slugs).sort().join() === [...updated.keys()].sort().join(), JSON.stringify(groups));
    check("gallery: the tuners are design tools, the rest are apps", (groups.find((g) => g.title === "Design tools")?.slugs ?? []).sort().join() === "motion-tuner,nightwire-tuner", JSON.stringify(groups));
    if (updated.has("prism")) check("gallery: the game has a section of its own, after the design tools", groups.at(-1)?.title === "Games" && groups.at(-1).slugs.join() === "prism" && !groups.find((g) => g.title === "Apps")?.slugs.includes("prism"), JSON.stringify(groups));
    const first = await page.locator("main li a").first().evaluate((card) => [...card.querySelectorAll("h3, p")].at(-1).getBoundingClientRect().bottom);
    check("gallery: the first card's title and description are in view at 1280 × 800", first <= 800, String(Math.round(first)));
    const cut = await page.locator("main li p").evaluateAll((all) => all.filter((p) => p.scrollHeight > p.clientHeight + 1).map((p) => p.textContent.slice(0, 40)));
    check("gallery: no description is cut off", cut.length === 0, cut.join("; "));

    await tag(page, "easing").click();
    await page.getByRole("link", { name: "Motion Tuner" }).click();
    await page.waitForURL("**/prototypes/motion-tuner");
    await page.goBack();
    await tag(page, "easing").waitFor();
    check("gallery: coming back from a prototype keeps the filter", (await tag(page, "easing").getAttribute("aria-pressed")) === "true" && (await slugs(page)).join() === "motion-tuner", (await slugs(page)).join());

    await search(page).fill("zzzq");
    await page.getByRole("button", { name: "Show all prototypes" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
    const focus = await page.evaluate(() => document.activeElement?.getAttribute("type"));
    check("gallery: Show all prototypes shows everything again and leaves focus in the search field", (await slugs(page)).length === shown.length && focus === "search" && new URL(page.url()).search === "", `${(await slugs(page)).length}, focus ${focus}, ${page.url()}`);

    const [opened] = await slugs(page);
    await page.locator("main li a").first().focus();
    await page.keyboard.press("Enter");
    await page.waitForURL("**/prototypes/*");
    check("gallery: Enter on a card opens it", page.url().endsWith(`/prototypes/${opened}`), page.url());
  });

  await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    // C-37: every card, prototype or project, has one cover: artwork drawn in the page, never a picture of a screen.
    const covers = () =>
      page.locator("main li, main article").evaluateAll((cards) =>
        cards.map((card) => {
          const all = [...card.querySelectorAll("svg[data-cover]")];
          const box = all[0]?.parentElement.getBoundingClientRect();
          return {
            id: all.length === 1 ? all[0].dataset.cover : "none",
            images: card.querySelectorAll("img").length,
            ground: all[0] ? getComputedStyle(all[0].querySelector("rect")).fill : "",
            hidden: all[0]?.getAttribute("aria-hidden") === "true",
            slice: all[0]?.getAttribute("preserveAspectRatio") === "xMidYMid slice",
            ratio: box ? box.width / box.height : 0,
          };
        }),
      );
    const themes = {};
    for (const [name, theme] of [["Light", "light"], ["Dark", "dark"]]) {
      await chooseTheme(page, name);
      themes[theme] = await covers();
    }
    const { light, dark } = themes;
    const ids = light.map((c) => c.id);
    check("gallery: every card has a cover of its own, and no picture of a screen", light.length > shown.length && new Set(ids).size === ids.length && !ids.includes("none") && !ids.includes("generic") && light.every((c) => c.images === 0), JSON.stringify(ids));
    check("gallery: covers are decoration, cropped and never stretched, all one shape", light.every((c) => c.hidden && c.slice && Math.abs(c.ratio - 1.6) < 0.02), JSON.stringify(light.map((c) => c.ratio.toFixed(3))));
    check("gallery: each theme has its own colours for every cover, and no two covers share a ground", light.every((c, i) => c.ground && c.ground !== dark[i].ground) && new Set(light.map((c) => c.ground)).size === light.length && new Set(dark.map((c) => c.ground)).size === dark.length, JSON.stringify([light.map((c) => c.ground), dark.map((c) => c.ground)]));
  });

  await withPage(browser, { viewport: { width: 375, height: 740 }, hasTouch: true }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const rows = await page.getByRole("group", { name: "Filter by tag" }).getByRole("button").evaluateAll((all) => new Set(all.map((b) => Math.round(b.getBoundingClientRect().top))).size);
    check("gallery: the tags take one row on a phone", rows === 1, String(rows));
  });

  await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const more = page.getByRole("region", { name: "More projects" });
    const layout = await more.evaluate((section) => ({
      below: section.getBoundingClientRect().top - Math.max(...[...document.querySelectorAll("main li a")].map((a) => a.getBoundingClientRect().bottom)),
      cards: section.querySelectorAll("article").length,
      stated: [...section.querySelectorAll("article")].every((a) => a.querySelector("h3") && /Status: \S/.test(a.textContent)),
      numbered: section.querySelectorAll("[data-entry-number]").length,
      links: [...section.querySelectorAll("a")].map((a) => a.href),
      details: [...section.querySelectorAll("article")].map((a) => [...a.querySelectorAll("a")].filter((l) => /^View project details: \S/.test(l.textContent)).map((l) => new URL(l.href).pathname)),
    }));
    check("more projects: below every prototype, each with a status, none with an entry number", layout.below > 0 && layout.cards > 0 && layout.stated && layout.numbered === 0, JSON.stringify(layout));
    // C-36: each card opens a page about the project. Any other link leaves Trail, and none opens a prototype.
    const inside = layout.links.filter((href) => href.startsWith(url));
    check("more projects: each card has one way to its own details page", layout.details.every((d) => d.length === 1 && /^\/projects\/[a-z0-9-]+$/.test(d[0])) && new Set(layout.details.flat()).size === layout.cards, JSON.stringify(layout.details));
    check("more projects: every other link leaves Trail over HTTPS, and none opens a prototype", layout.links.every((href) => (href.startsWith(url) ? new URL(href).pathname.startsWith("/projects/") : href.startsWith("https://"))) && inside.length === layout.cards, layout.links.join(", "));
    const count = () => page.locator("[data-entry-count]").textContent();
    const all = await count();
    await search(page).fill("LaunchPad");
    await page.waitForTimeout(200);
    check("more projects: left out of the count and the search", all === `${shown.length} prototypes` && (await count()) === `0 of ${all}` && (await more.isVisible()), `${all}; ${await count()}`);
    const note = page.getByText("Pebble is a separate project, listed below under More projects.");
    await search(page).fill("pebble");
    await note.waitFor();
    check("more projects: searching for one by name says where it is, and still counts no prototype", (await count()) === `0 of ${all}` && (await more.getByRole("heading", { name: "Pebble" }).isVisible()), await count());
    await search(page).fill("zzzq");
    await note.waitFor({ state: "detached" });
    check("more projects: a search that finds nothing at all names none", (await page.getByText("No prototypes match your search.").isVisible()) && (await page.getByText(/separate project/).count()) === 0);
  });
}
