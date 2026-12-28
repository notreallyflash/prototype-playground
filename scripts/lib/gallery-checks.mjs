// The gallery as a visitor uses it: order, filters, coming back, themes, keyboard. Called by check-ui.mjs.

/** @param {{ check: Function, withPage: Function, prototypes: { slug: string, metadata: { updatedAt: string, hidden: boolean, tags: string[] } }[] }} tools */
export async function galleryChecks(browser, url, { check, withPage, prototypes }) {
  const shown = prototypes.filter((p) => !p.metadata.hidden);
  const newestFirst = [...shown].sort((a, b) => Date.parse(b.metadata.updatedAt) - Date.parse(a.metadata.updatedAt)).map((p) => p.slug);
  const slugs = (page) => page.locator("main li a").evaluateAll((links) => links.map((a) => a.getAttribute("href").split("/").pop()));
  const search = (page) => page.getByRole("searchbox", { name: "Search prototypes" });
  const tag = (page, name) => page.getByRole("group", { name: "Filter by tag" }).getByRole("button", { name });

  await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    check("gallery: newest update first, without hidden ones", (await slugs(page)).join() === newestFirst.join(), (await slugs(page)).join());
    const cut = await page.locator("main li p").evaluateAll((all) => all.filter((p) => p.scrollHeight > p.clientHeight + 1).map((p) => p.textContent.slice(0, 40)));
    check("gallery: no description is cut off", cut.length === 0, cut.join("; "));

    await tag(page, "easing").click();
    await page.getByRole("link", { name: "Motion Tuner" }).click();
    await page.waitForURL("**/prototypes/motion-tuner");
    await page.goBack();
    await tag(page, "easing").waitFor();
    check("gallery: coming back from a prototype keeps the filter", (await tag(page, "easing").getAttribute("aria-pressed")) === "true" && (await slugs(page)).join() === "motion-tuner", (await slugs(page)).join());

    await search(page).fill("zzzq");
    await page.getByRole("button", { name: "Clear filters" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
    const focus = await page.evaluate(() => document.activeElement?.getAttribute("type"));
    check("gallery: Clear filters shows everything again and leaves focus in the search field", (await slugs(page)).length === shown.length && focus === "search" && new URL(page.url()).search === "", `${(await slugs(page)).length}, focus ${focus}, ${page.url()}`);

    await page.locator("main li a").first().focus();
    await page.keyboard.press("Enter");
    await page.waitForURL("**/prototypes/*");
    check("gallery: Enter on a card opens it", page.url().endsWith(`/prototypes/${newestFirst[0]}`), page.url());
  });

  await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const showing = () =>
      page.locator("main li").evaluateAll((cards) =>
        cards.map((card) => {
          const images = [...card.querySelectorAll("img")].filter((i) => getComputedStyle(i).opacity === "1");
          return images.length === 1 && images[0].complete && images[0].naturalWidth > 0 ? /-(light|dark)\.webp/.exec(images[0].src)?.[1] : "none";
        }),
      );
    const themes = {};
    for (const [name, theme] of [["Light", "light"], ["Dark", "dark"]]) {
      await page.getByRole("button", { name, exact: true }).click();
      themes[theme] = await showing();
    }
    check("gallery: each theme shows its own thumbnails, at once", Object.entries(themes).every(([theme, all]) => all.length === shown.length && all.every((t) => t === theme)), JSON.stringify(themes));
  });

  await withPage(browser, { viewport: { width: 375, height: 740 }, hasTouch: true }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const rows = await page.getByRole("group", { name: "Filter by tag" }).getByRole("button").evaluateAll((all) => new Set(all.map((b) => Math.round(b.getBoundingClientRect().top))).size);
    check("gallery: the tags take one row on a phone", rows === 1, String(rows));
  });
}
