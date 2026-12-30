// The way back to the gallery, from every prototype and its documentation, wherever the page is scrolled. Called by check-ui.mjs.

import { chooseTheme } from "./theme-checks.mjs";

const SIZES = [
  ["narrow", { width: 320, height: 640 }],
  ["mobile", { width: 375, height: 740 }],
  ["landscape", { width: 740, height: 375 }],
  ["desktop", { width: 1280, height: 800 }],
];

const galleryLink = (page) => page.getByRole("navigation", { name: "Trail" }).getByRole("link", { name: "Gallery" });

/** Whether the link is on the screen with its word showing, and is what a press there would reach. */
const reach = (page) =>
  galleryLink(page).evaluate((link) => {
    const box = link.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents([...link.querySelectorAll("span")][0].firstChild);
    const word = range.getBoundingClientRect();
    return {
      text: range.toString(),
      onScreen: box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth,
      onTop: link.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)),
      large: box.width >= 44 && box.height >= 44,
      wordShows: word.width > 20 && word.left >= box.left && word.right <= box.right && word.top >= box.top && word.bottom <= box.bottom,
      scrolled: Math.round(scrollY),
    };
  });
const ok = (r) => r.text === "Gallery" && r.onScreen && r.onTop && r.large && r.wordShows;

const toTheEnd = (page) => page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));

/**
 * Trail's frame around a prototype is the header and nothing else: the
 * prototype has the whole width and the rest of the height, and the theme
 * control says what it does.
 */
export async function frameChecks(browser, url, { check, withPage, slugs }) {
  await withPage(browser, { viewport: { width: 1440, height: 900 }, colorScheme: "dark", reducedMotion: "reduce" }, async (page) => {
    for (const slug of slugs) {
      await page.goto(`${url}/prototypes/${slug}`, { waitUntil: "networkidle" });
      const bad = [];
      for (const width of [320, 375, 640, 768, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        const at = await page.evaluate(() => {
          const header = document.querySelector("[data-trail-header]");
          const main = document.querySelector("main").getBoundingClientRect();
          const buttons = [...header.querySelectorAll("button[aria-label^='Theme: ']")].map((b) => {
            const words = document.createRange();
            words.selectNodeContents(b);
            const [box, text] = [b.getBoundingClientRect(), words.getBoundingClientRect()];
            return { word: b.innerText.trim(), ok: box.width >= 44 && box.height >= 44 && box.right <= innerWidth && text.left >= box.left && text.right <= box.right && text.top >= box.top && text.bottom <= box.bottom };
          });
          return {
            header: header.offsetHeight, said: getComputedStyle(document.documentElement).getPropertyValue("--trail-header"), main: [main.left, main.width, main.top],
            buttons: buttons.length, words: buttons.map((b) => b.word).join(), fits: buttons.every((b) => b.ok) && header.scrollWidth <= header.clientWidth && document.documentElement.scrollWidth <= innerWidth, width: document.documentElement.clientWidth,
          };
        });
        // One button: its icon alone on a phone, with the choice in words from sm: up.
        const ok = at.header === 52 && at.said === "3.25rem" && at.main[0] === 0 && at.main[1] === at.width && at.main[2] === 52 && at.buttons === 1 && at.words === (width < 640 ? "" : "Dark") && at.fits;
        if (!ok) bad.push({ width, ...at });
      }
      check(`frame: ${slug} has the whole width below a 52px header, and one theme button that fits, from 320 to 1440px`, bad.length === 0, JSON.stringify(bad));
    }

    // Each choice, against a device that wants the other, and Match device with a device that changes.
    const bar = { dark: "#100e0c", light: "#f9f6f1" };
    const shows = async (choice, theme) => {
      const at = await page.waitForFunction(([choice, theme, color]) => {
        const named = [...document.querySelectorAll("[data-trail-header] button[aria-label^=Theme]")].map((b) => b.getAttribute("aria-label")).join();
        const metas = [...document.querySelectorAll("meta[name=theme-color]")];
        return named === `Theme: ${choice}` && document.documentElement.classList.contains("dark") === (theme === "dark") && metas.length === 1 && metas[0].content === color;
      }, [choice, theme, bar[theme]], { timeout: 3000 }).then(() => true, () => false);
      return at;
    };
    const seen = [];
    await chooseTheme(page, "Light");
    seen.push(["Light on a dark device", await shows("Light", "light")]);
    await page.reload({ waitUntil: "networkidle" });
    seen.push(["Light, reloaded", await shows("Light", "light")]);
    await chooseTheme(page, "Match device");
    seen.push(["Match device on a dark device", await shows("Match device", "dark")]);
    await page.emulateMedia({ colorScheme: "light" });
    seen.push(["Match device, the device turns light", await shows("Match device", "light")]);
    await page.reload({ waitUntil: "networkidle" });
    seen.push(["Match device, reloaded", await shows("Match device", "light")]);
    await chooseTheme(page, "Dark");
    seen.push(["Dark on a light device", await shows("Dark", "dark")]);
    for (const name of ["Light", "Match device", "Dark", "Light", "Dark", "Match device"]) await chooseTheme(page, name);
    seen.push(["Match device after switching fast", await shows("Match device", "light")]);
    const wrong = seen.filter(([, ok]) => !ok).map(([what]) => what);
    check("frame: Light, Dark and Match device set the page, the theme button's name and the browser's bar", wrong.length === 0, wrong.join("; "));
  });
}

/** @param {{ check: Function, withPage: Function, slugs: string[] }} tools */
export async function galleryLinkChecks(browser, url, { check, withPage, slugs }) {
  const paths = slugs.flatMap((slug) => [`/prototypes/${slug}`, `/how-it-works/${slug}`]);

  await Promise.all(SIZES.map(([size, viewport]) =>
    withPage(browser, { viewport, hasTouch: size !== "desktop" }, async (page, errors) => {
      for (const path of paths) {
        await page.goto(`${url}${path}`, { waitUntil: "networkidle" });
        const top = await reach(page);
        await toTheEnd(page);
        const end = await reach(page);
        // The title beside it is whole from 375px up.
        const fits = await page.evaluate(() => {
          const title = document.querySelector("[data-trail-header] nav .truncate");
          return document.documentElement.scrollWidth <= innerWidth && (innerWidth < 375 || title.scrollWidth <= title.clientWidth);
        });
        check(`gallery link ${size}: ${path} shows "Gallery" at the top and at the end of the page`, ok(top) && ok(end) && fits, JSON.stringify({ top, end, fits }));
        const link = galleryLink(page);
        if (size === "desktop") await link.click();
        else await link.tap();
        await page.waitForURL(`${url}/`);
        await page.locator("main li a").first().waitFor();
        const at = await page.evaluate(() => ({ cards: document.querySelectorAll("main li a").length, scrolled: scrollY }));
        check(`gallery link ${size}: one press on ${path} opens the gallery, from its top`, at.cards >= slugs.length && at.scrolled === 0, JSON.stringify(at));
      }
      check(`gallery link ${size}: no console errors`, errors.length === 0, errors.join(" | "));
    }),
  ));

  // Going back up a long page with the keyboard, nothing that gets focus is under the header.
  const scrolling = ["nightwire", "stockroom"].filter((slug) => slugs.includes(slug));
  await Promise.all(scrolling.map((slug) =>
    withPage(browser, { viewport: { width: 375, height: 740 }, reducedMotion: "reduce" }, async (page) => {
      await page.goto(`${url}/prototypes/${slug}`, { waitUntil: "networkidle" });
      await toTheEnd(page);
      await page.locator("main").getByRole("button").last().focus();
      const covered = [];
      let scrolled = 0;
      let stops = 0;
      for (; stops < 60; stops++) {
        await page.keyboard.press("Shift+Tab");
        const at = await page.evaluate(() => {
          const el = document.activeElement;
          const header = document.querySelector("[data-trail-header]");
          return { name: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 30), top: el.getBoundingClientRect().top - header.getBoundingClientRect().bottom, inHeader: header.contains(el), scrollY };
        });
        if (at.inHeader) break;
        if (at.scrollY > 0) scrolled++;
        if (at.top < 0) covered.push(at);
      }
      check(`gallery link: ${slug}, Shift+Tab from the end keeps the focused control clear of the header`, stops > 5 && scrolled > 5 && covered.length === 0, JSON.stringify({ stops, scrolled, covered }));
    }),
  ));

  await frameChecks(browser, url, { check, withPage, slugs });

  if (!slugs.includes("nightwire")) return;
  // Nightwire's week stays in view beside the list, below the header.
  await withPage(browser, { viewport: { width: 1280, height: 800 } }, async (page) => {
    await page.goto(`${url}/prototypes/nightwire`, { waitUntil: "networkidle" });
    // Not to the very end, where the end of the board pushes any sticky column up.
    await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
    const at = await page.evaluate(() => {
      const header = document.querySelector("[data-trail-header]").getBoundingClientRect();
      const h1 = document.querySelector("h1").getBoundingClientRect();
      return { header: header.bottom, h1: h1.top, scrollY };
    });
    check("gallery link: nightwire's week column sticks below the header", at.scrollY === 300 && at.header === 52 && at.h1 >= at.header, JSON.stringify(at));

    // Rows slide in a view transition: the header is a layer of its own, above them.
    const layers = await page.evaluate(async () => {
      const original = document.startViewTransition.bind(document);
      let transition;
      document.startViewTransition = (update) => (transition = original(update));
      [...document.querySelectorAll("main [role=checkbox], main button[aria-label^='Mark']")].at(-1)?.click();
      if (!transition) return null;
      await transition.ready;
      const names = document.getAnimations().map((a) => a.effect?.pseudoElement ?? "").filter((p) => p.startsWith("::view-transition"));
      return names.some((n) => n.includes("(trail-header)"));
    });
    check("gallery link: nightwire's sliding rows pass under the header", layers === true, String(layers));
  });
}
