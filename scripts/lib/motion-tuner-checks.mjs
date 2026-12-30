// Motion Tuner's workbench checks: the graph, the numbers, the preview and
// the CSS always agree, and play, pause, replay, compare and copy work.
//
//   node scripts/lib/motion-tuner-checks.mjs               against the existing production build
//   node scripts/lib/motion-tuner-checks.mjs --url <url>   against a running dev server
//
// check:ui runs them too, so CI does.
import path from "node:path";
import { pathToFileURL } from "node:url";

const LAYOUTS = [
  ["mobile", { width: 375, height: 740 }],
  ["desktop", { width: 1280, height: 800 }],
];

const button = (page, name) => page.getByRole("button", { name, exact: true });
const field = (page, name) => page.getByRole("spinbutton", { name: `${name} value` });
const handle = (page, n) => page.getByRole("slider", { name: `Handle ${n},` });
const css = (page) => page.locator("[data-css]").innerText();
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("trail:motion-tuner:settings")));
const isMobile = (page) => page.viewportSize().width < 1024;

/** Below lg: the numbers are in the drawer. */
async function openControls(page) {
  const toggle = button(page, "Controls");
  if (!isMobile(page) || (await toggle.getAttribute("aria-expanded")) === "true") return;
  await toggle.click();
  await page.waitForTimeout(400);
}

/** On a narrow stage, from the example to the graph. */
const showCurve = (page) => button(page, "Curve").filter({ visible: true }).click();

/** The example's moving part: how far open it is, and what moves it. */
const part = (page, which = 0) =>
  page.locator("[data-example] [style*='--motion-duration']").nth(which).evaluate((copy) => {
    const el = copy.querySelector("[class*=moves]");
    const box = el.offsetParent.getBoundingClientRect();
    const at = el.getBoundingClientRect();
    const running = el.getAnimations().filter((a) => a.playState !== "finished").map((a) => a.effect.getTiming());
    return { open: 1 - (at.left - box.left) / box.width, easing: running[0]?.easing ?? null, duration: running[0]?.duration ?? null };
  });

/** Where everything on screen says the curve is, each read from its own place. */
async function readings(page) {
  const fields = await Promise.all(["X1", "Y1", "X2", "Y2"].map(async (name) => Number(await field(page, name).inputValue())));
  return page.evaluate((fields) => {
    const plot = document.querySelector("[data-playhead]").closest("[class*='container-type']").getBoundingClientRect();
    const near = (a, b, by) => a.length === b.length && a.every((n, i) => Math.abs(n - b[i]) <= by);
    const numbers = (text) => (text.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const handles = [...document.querySelectorAll("[aria-label^='Handle ']")].flatMap((el) => {
      const r = el.getBoundingClientRect();
      return [(r.x + r.width / 2 - plot.x) / plot.width, 1.5 - ((r.y + r.height / 2 - plot.y) / plot.height) * 2];
    });
    const [, , x1, y1, x2, y2] = numbers(document.querySelector("[data-curve=current]").getAttribute("d"));
    const path = [x1, 1 - y1, x2, 1 - y2];
    const css = numbers(document.querySelector("[data-css] output").textContent);
    const animation = document.querySelector("[data-preview=current]").getAnimations()[0];
    const { easing, duration } = animation.effect.getTiming();
    const preview = numbers(easing.replace("cubic-bezier", ""));
    const saidDuration = Number(/(\d+) ms/.exec(document.querySelector("[data-feel]").textContent)[1]);
    return {
      agree: near(handles, fields, 0.01) && near(path, fields, 0.0001) && near(css, fields, 0.0001) && near(preview, fields, 0.0001) && duration === saidDuration,
      fields, handles, path, css, preview, duration, saidDuration,
    };
  }, fields);
}

/** Drags a handle to a point on the graph, with the mouse. */
async function drag(page, n, [x, y], { release = true } = {}) {
  const from = await handle(page, n).boundingBox();
  const plot = await page.locator("[data-playhead]").evaluate((el) => {
    const r = el.closest("[class*='container-type']").getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(plot.x + x * plot.width, plot.y + ((1.5 - y) / 2) * plot.height, { steps: 12 });
  if (release) await page.mouse.up();
}

/** A real touch: Chromium's own touch input, with its touch-action and scrolling, not a mouse. */
async function touchscreen(page) {
  const client = await page.context().newCDPSession(page);
  const send = (type, touchPoints) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
  return async (from, to, { release = true, steps = 12 } = {}) => {
    await send("touchStart", [from]);
    for (let i = 1; i <= steps; i++) {
      await send("touchMove", [{ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }]);
      await page.waitForTimeout(16);
    }
    if (release) await send("touchEnd", []);
  };
}

/** The graph's plot on screen, and the point on it for a curve value. */
async function plotOf(page) {
  const box = await page.locator("[data-playhead]").evaluate((el) => {
    const r = el.closest("[class*='container-type']").getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  return (x, y) => ({ x: box.x + x * box.width, y: box.y + ((1.5 - y) / 2) * box.height });
}

/** How far the page, the stage and the controls have scrolled. */
const scrolled = (page) =>
  page.evaluate(() => {
    const scrollers = (el) => (el ? [el, ...scrollers(el.parentElement)] : []);
    const top = (el) => scrollers(el).reduce((sum, e) => sum + e.scrollTop, 0);
    return { page: scrollY, stage: top(document.querySelector("[data-playhead]")), controls: top([...document.querySelectorAll("[role=spinbutton]")].at(-1)) };
  });

/** The object, and the dot on the graph, as fractions of their ways. */
const preview = (page) =>
  page.evaluate(() => {
    const object = document.querySelector("[data-preview=current]");
    const lane = object.parentElement.getBoundingClientRect();
    const o = object.getBoundingClientRect();
    const head = document.querySelector("[data-playhead]");
    const plot = head.closest("[class*='container-type']").getBoundingClientRect();
    const h = head.getBoundingClientRect();
    const animation = object.getAnimations()[0];
    return {
      object: (o.x - lane.x) / (lane.width - o.width),
      dotX: (h.x + h.width / 2 - plot.x) / plot.width,
      dotY: 1.5 - ((h.y + h.height / 2 - plot.y) / plot.height) * 2,
      time: animation.currentTime / animation.effect.getTiming().duration,
      state: animation.playState,
    };
  });

/** The feels to start from; the panel and the stage of a narrow screen both have them. */
const feel = (page, name) => page.getByRole("group", { name: "Pick a feel" }).filter({ visible: true }).first().getByRole("button", { name });

/** Runs the code a visitor copies on a page of its own: does it move as tuned? */
async function runs(page, css, use) {
  await page.mouse.move(600, 600); // off it, so that pointing at it is a change
  await page.setContent(`<style>${css}</style><div class="${use}" style="width:100px;height:100px">x</div>`);
  if (use === "dialog") await page.evaluate(() => (document.body.offsetWidth, document.querySelector(".dialog").classList.add("open")));
  if (use === "button" || use === "card") await page.locator(`.${use}`).hover();
  return page.evaluate(() => {
    const [animation] = document.getAnimations();
    const timing = animation?.effect.getTiming();
    // A keyframe animation has its easing on its frames.
    return animation ? { duration: timing.duration, easing: animation instanceof CSSAnimation ? animation.effect.getKeyframes()[0].easing : timing.easing } : null;
  });
}

/** Someone's first visit, start to finish, and the code they leave with. */
async function firstVisitChecks(browser, url, { check, withPage }) {
  const visit = (options, fn) =>
    withPage(browser, { permissions: ["clipboard-read", "clipboard-write"], ...options }, async (page, errors) => {
      await page.goto(`${url}/prototypes/motion-tuner`, { waitUntil: "networkidle" });
      await fn(page, errors);
    });
  const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());

  await visit({ viewport: LAYOUTS[1][1] }, async (page, errors) => {
    const name = "motion-tuner first visit";
    const seen = await page.evaluate(() => [...document.querySelectorAll("p, h2, button")].filter((el) => el.checkVisibility() && el.getBoundingClientRect().bottom <= innerHeight).map((el) => el.textContent).join("|"));
    check(`${name}: the first screen says what easing is, what to pick and how to shape it`, ["speeds up and slows down", "Pick a feel", "Settle in", "Drag 1 to shape the start", "Use it"].every((text) => seen.includes(text)), seen);
    await feel(page, /^Glide/).click();
    check(`${name}: a feel is one press`, (await css(page)) === "cubic-bezier(0.65, 0, 0.35, 1)" && (await feel(page, /^Glide/).getAttribute("aria-pressed")) === "true");
    await handle(page, 1).focus();
    await page.keyboard.press("ArrowLeft");
    check(`${name}: shaping it makes it yours, and the hint to drag has done its job`, (await page.getByText("Your curve", { exact: true }).count()) > 0 && (await page.getByText("Drag 1 to shape").count()) === 0);
    await button(page, "Compare with the default").click();
    await page.locator("[data-preview=compared]").waitFor();
    const easing = await page.locator("[data-preview=compared]").evaluate((el) => el.getAnimations()[0].effect.getTiming().easing);
    check(`${name}: one press compares it with what browsers use`, easing === "cubic-bezier(0.25, 0.1, 0.25, 1)", easing);
    await button(page, "Stop comparing").click();
    await page.locator("[data-preview=compared]").waitFor({ state: "detached" });
    check(`${name}: and one stops it`, true);

    // The code, by keyboard, then run on another page.
    await button(page, "Use it").focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "Use it in your project" });
    await sheet.waitFor();
    await page.waitForFunction(() => document.querySelector("[role=dialog]").contains(document.activeElement));
    const tuned = await css(page);
    for (const [value, expected] of [["easing", tuned], ["duration", "500ms"], ["transition", `transition: transform 500ms ${tuned};`]]) {
      await button(sheet, `Copy ${value}`).focus();
      await page.keyboard.press("Enter");
      await sheet.getByText("Copied", { exact: true }).first().waitFor();
      check(`${name}: the ${value} is copied on its own`, (await clipboard(page)) === expected, await clipboard(page));
    }
    const taken = {};
    for (const use of ["Button", "Card", "Dialog", "Page"]) {
      await button(sheet, use).focus();
      await page.keyboard.press("Enter");
      const demo = sheet.locator("[data-demo]");
      const moved = await page.waitForFunction((use) => document.querySelector(`[data-demo=${use}]`)?.getAnimations({ subtree: true }).some((a) => (a.effect.getKeyframes()[0].easing + a.effect.getTiming().easing).includes("cubic-bezier(0.64, 0, 0.35, 1)")), use.toLowerCase(), { timeout: 2000 }).then(() => true, () => false);
      check(`${name}: ${use} is shown moving on the tuned curve`, moved && (await demo.boundingBox()).height >= 100);
      await button(sheet, "Copy CSS").click();
      taken[use.toLowerCase()] = await clipboard(page);
    }
    await button(sheet, "Copy JavaScript").click();
    const script = await clipboard(page);
    await button(sheet, "Copy Tailwind CSS 4").click();
    const tailwind = await clipboard(page);
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
    check(`${name}: Escape closes it, back on its button`, await page.waitForFunction(() => document.activeElement?.textContent === "Use it", null, { timeout: 2000 }).then(() => true, () => false));
    check(`${name}: no console errors`, errors.length === 0, errors.join(" | "));

    await page.goto("about:blank");
    for (const [use, code] of Object.entries(taken)) {
      const ran = await runs(page, code, use);
      check(`motion-tuner code: the CSS for a ${use} runs on another page, as tuned`, ran?.duration === 500 && ran.easing === tuned, JSON.stringify(ran));
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const [use, code] of Object.entries(taken)) check(`motion-tuner code: the CSS for a ${use} is still with reduced motion`, (await runs(page, code, use)) === null);
    const play = () => page.evaluate((script) => {
      const element = document.createElement("div");
      document.body.append(element);
      new Function("element", script)(element);
      const { duration, easing } = element.getAnimations()[0]?.effect.getTiming() ?? { duration: 0 };
      return { duration, easing };
    }, script);
    check("motion-tuner code: the JavaScript is still with reduced motion", (await play()).duration === 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const played = await play();
    check("motion-tuner code: the JavaScript runs as tuned", played.duration === 500 && played.easing === tuned, JSON.stringify(played));
    const { compile } = await import("tailwindcss");
    const built = (await compile(`${tailwind}\n@tailwind utilities;`)).build(/class="([^"]+)"/.exec(tailwind)[1].split(" "));
    check("motion-tuner code: Tailwind builds the classes as tuned", built.includes(tuned) && built.includes("--ease-custom") && /duration: 500ms/.test(built) && built.includes("transition-property: transform"), built);
    check("motion-tuner code: Tailwind's classes are still with reduced motion", /prefers-reduced-motion: reduce\) \{[^}]*transition-property: none/.test(built), built);
  });

  // Phones: the feels are on the first screen, and nothing lies over anything else, comparing or not.
  await Promise.all([[320, 568], [375, 553], [390, 664], [375, 740], [390, 844]].map(([width, height]) =>
    visit({ viewport: { width, height }, hasTouch: true, isMobile: true }, async (page) => {
      const name = `motion-tuner first visit ${width}×${height}`;
      const clear = () =>
        page.evaluate(() => {
          const shown = [...document.querySelectorAll("[data-example], [data-feel], [data-feel] + p, [data-preview], [data-css]")].filter((el) => el.checkVisibility({ visibilityProperty: true })).map((el) => (el.closest(".cursor-pointer") ?? el).getBoundingClientRect());
          const rows = [...new Map(shown.map((r) => [r.top, r])).values()].sort((a, b) => a.top - b.top);
          return { ok: rows.every((r, i) => i === 0 || r.top >= rows[i - 1].bottom - 1) && document.documentElement.scrollWidth <= innerWidth, rows: rows.map((r) => [Math.round(r.top), Math.round(r.bottom)]) };
        });
      await feel(page, "Pop").tap();
      check(`${name}: a feel is one tap from the first screen`, (await css(page)).replace(/\s+/g, " ") === "cubic-bezier(0.175, 0.885, 0.32, 1.275)", await css(page));
      const alone = await clear();
      check(`${name}: nothing overlaps`, alone.ok, JSON.stringify(alone));
      if (height >= 664) {
        await button(page, "Compare with the default").tap();
        await page.waitForTimeout(500);
        const both = await clear();
        check(`${name}: nothing overlaps while comparing`, both.ok, JSON.stringify(both));
      }
      // Every example and the curve are one tap away, and there is a way back.
      for (const [tab, words] of [["Stock", "Blue centrefeed"], ["Task", "Print the badges"], ["Room", "Cedar room"]]) {
        await button(page, tab).filter({ visible: true }).tap();
        check(`${name}: ${tab} is one tap away`, (await page.locator("[data-example] button").innerText()).includes(words));
      }
      await showCurve(page);
      const graph = await page.locator("[data-curve=current]").isVisible();
      await button(page, "Room").or(button(page, "In use")).filter({ visible: true }).first().tap();
      check(`${name}: so is the curve, and the way back`, graph && (await page.locator("[data-example] button").isVisible()));
      await button(page, "Use it").tap();
      const sheet = page.getByRole("dialog", { name: "Use it in your project" });
      await sheet.waitFor();
      await page.waitForTimeout(400);
      const box = await sheet.evaluate((el) => ({ side: el.scrollWidth - el.clientWidth, small: [...el.querySelectorAll("button")].filter((b) => b.getBoundingClientRect().width < 44 || b.getBoundingClientRect().height < 44).length }));
      check(`${name}: the code fits the screen, with 44px buttons`, box.side <= 0 && box.small === 0, JSON.stringify(box));
    }),
  ));
}

/** Nothing made by hand is lost: Undo, saved curves, and what a comparison says. */
export async function keepChecks(browser, url, { check, withPage }) {
  const visit = (options, fn) =>
    withPage(browser, options, async (page, errors) => {
      await page.goto(`${url}/prototypes/motion-tuner`, { waitUntil: "networkidle" });
      await fn(page, errors);
      check(`motion-tuner keep ${options.viewport.width}: no console errors`, errors.length === 0, errors.join(" | "));
    });
  const state = (page) => page.evaluate(() => ["settings", "compare", "saved"].map((key) => JSON.parse(localStorage.getItem(`trail:motion-tuner:${key}`))));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const off = async (page, name) => (await button(page, name).getAttribute("aria-disabled")) === "true" || (await button(page, name).isDisabled());

  await visit({ viewport: LAYOUTS[1][1] }, async (page) => {
    const name = "motion-tuner keep";
    check(`${name}: there is nothing to undo at first`, await off(page, "Undo"));
    await drag(page, 1, [0.7, 0.2]);
    await field(page, "Duration").fill("730");
    await page.waitForTimeout(700); // the drag and the typing are one gesture, over now
    await button(page, "Pin this one").click();
    const [mine, pinned] = await state(page);
    check(`${name}: pinned, both are said to be the same`, await page.getByText("Both are the same.").first().isVisible());
    check(`${name}: the pinned copy has a name of its own`, (await page.getByText("Pinned curve", { exact: true }).count()) > 0 && (await page.getByText("Your curve", { exact: true }).count()) > 0);

    // Each way to lose it, and back.
    for (const press of ["Reset", "Randomize", "Out expo"]) {
      await button(page, press).click();
      const lost = await state(page);
      await button(page, "Undo").click();
      const [settings, compared] = await state(page);
      check(`${name}: ${press} is undone, with the comparison`, !same(lost[0], mine) && same(settings, mine) && same(compared, pinned), JSON.stringify([mine, lost, settings, compared]));
    }
    check(`${name}: Undo says what it undid`, await page.getByRole("status").getByText("Preset undone").count() === 1);
    await button(page, "Reset").click();
    await page.keyboard.press("Control+z");
    check(`${name}: Ctrl+Z does the same`, same((await state(page))[0], mine));
    await button(page, "Linear").click();
    check(`${name}: the comparison says how the two differ`, await page.getByText(/^After \d+% of the time, solid is \d+% there and dashed is \d+%\.$/).filter({ visible: true }).count() === 1);
    await button(page, "Undo").click();

    // Saved: the curve with its duration, through Reset and a reload.
    await button(page, "Save this curve").click();
    const row = page.getByRole("list", { name: "Your curves" }).filter({ visible: true }).getByRole("button", { name: "Curve 1 730 ms" });
    check(`${name}: a saved curve is listed with its duration, and marked`, (await row.getAttribute("aria-pressed")) === "true" && (await off(page, "Saved as Curve 1")));
    await button(page, "Reset").click();
    await page.reload({ waitUntil: "networkidle" });
    await row.click();
    check(`${name}: it comes back after Reset and a reload`, same((await state(page))[0], mine));
    await button(page, "Out expo").click();
    await page.getByLabel("Compare with").filter({ visible: true }).selectOption({ label: "Curve 1" });
    check(`${name}: it can be compared with, under its name`, same((await state(page))[1], mine.curve) && (await page.getByText("Curve 1", { exact: true }).filter({ visible: true }).count()) >= 2);
    await button(page, "Remove Curve 1").click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("trail:motion-tuner:saved")).length === 0);
    await button(page, "Undo").click();
    await row.waitFor(); // it opens from no height
    check(`${name}: removing it can be undone`, same(((one) => one && { ...one, id: undefined })((await state(page))[2]?.[0]), mine) && (await row.count()) === 1, JSON.stringify(await state(page)));

    const footer = await button(page, "Randomize").evaluate((el) => [el.getBoundingClientRect().right, el.parentElement.getBoundingClientRect().right - 16]);
    check(`${name}: Undo, Reset and Randomize fit the panel`, footer[0] <= footer[1] + 0.5, footer.join());

    // The handle says where it is while it moves, inside the graph.
    for (const to of [[0.02, 1.45], [0.98, -0.45], [0.5, 0.5]]) {
      await drag(page, 2, to, { release: false });
      const seen = await handle(page, 2).evaluate((el) => {
        const tag = el.querySelector("[data-readout]");
        const [r, g] = [tag, el.closest("[class*='container-type']").parentElement].map((e) => e.getBoundingClientRect());
        return { text: tag.textContent, ok: getComputedStyle(tag).visibility === "visible" && r.left >= g.left && r.right <= g.right && r.top >= g.top && r.bottom <= g.bottom };
      });
      await page.mouse.up();
      check(`${name}: a handle dragged to ${to} shows it`, seen.ok && same(seen.text.split(", ").map(Number), to), JSON.stringify(seen));
    }
  });

  await Promise.all([[320, 568], [375, 740]].map(([width, height]) =>
    visit({ viewport: { width, height }, hasTouch: true, isMobile: true }, async (page) => {
      const name = `motion-tuner keep ${width}×${height}`;
      const words = ["Play", "Replay", "Use it", "Controls", "Undo", "Reset", "Randomize"];
      const wrong = await page.evaluate((words) => {
        const buttons = [...document.querySelectorAll("button")].filter((b) => b.checkVisibility());
        return words.filter((word) => {
          const b = buttons.find((b) => b.innerText.trim().replace("Pause", "Play") === word); // it plays by itself at first
          const text = b && document.createRange();
          text?.selectNodeContents(b);
          const [r, t] = [b?.getBoundingClientRect(), text?.getBoundingClientRect()];
          return !b || r.width < 44 || r.height < 44 || r.right > innerWidth || t.width > r.width || t.height > r.height;
        });
      }, words);
      check(`${name}: every action has its word, inside a 44px button`, wrong.length === 0, wrong.join());
      await button(page, "Randomize").tap();
      await button(page, "Undo").tap();
      check(`${name}: Undo is one tap from Randomize`, (await css(page)).replace(/\s+/g, " ") === "cubic-bezier(0.25, 1, 0.5, 1)");
      await openControls(page);
      await button(page, "Save this curve").tap();
      await button(page, "Remove Curve 1").waitFor();
      check(`${name}: saving works, and nothing is wider than the screen`, (await state(page))[2].length === 1 && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)));
    }),
  ));
}

/** Commas typed into the fields, in browsers set to places that read them differently. */
export async function typedNumberChecks(browser, url, { check, withPage }) {
  for (const [locale, timezoneId] of [["ar-KW", "Asia/Kuwait"], ["de-DE", "America/Los_Angeles"]]) {
    await withPage(browser, { viewport: { width: 1280, height: 800 }, locale, timezoneId }, async (page, errors) => {
      const name = `motion-tuner typed numbers, ${locale}`;
      await page.goto(`${url}/prototypes/motion-tuner`, { waitUntil: "networkidle" });
      const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("trail:motion-tuner:settings")));
      const duration = field(page, "Duration");
      /** Key by key, since a number applies as soon as it is one; then leaves the field. */
      const type = async (into, text) => {
        await into.click();
        await into.press("ControlOrMeta+a");
        await into.pressSequentially(text);
        await into.press("Tab");
      };

      const taken = [];
      for (const [text, ms] of [["1,200", 1200], ["900", 900], ["+1,200", 1200], ["3,000", 3000], ["250.5", 251], ["50", 100], ["12,000", 3000]]) {
        await type(duration, text);
        const now = [await duration.inputValue(), (await stored()).duration];
        if (now[0] !== String(ms) || now[1] !== ms) taken.push([text, ...now]);
      }
      check(`${name}: a duration takes commas between thousands, and shows none`, taken.length === 0, JSON.stringify(taken));

      await type(duration, "730");
      const moved = [];
      for (const text of ["1,20", "1,2", "0,500", "12,00", "1,2000", "1.200", "150,5", "abc"]) {
        await type(duration, text);
        const now = [await duration.inputValue(), (await stored()).duration];
        if (now[0] !== "730" || now[1] !== 730) moved.push([text, ...now]);
      }
      check(`${name}: an unclear duration changes nothing`, moved.length === 0, JSON.stringify(moved));

      // Pasted or filled in at once.
      await duration.fill("1,20");
      await duration.press("Enter");
      const refused = await duration.inputValue();
      await duration.fill("1,200");
      await duration.press("Enter");
      check(`${name}: the same all at once`, refused === "730" && (await duration.inputValue()) === "1200", refused);

      await type(field(page, "X1"), "0,25");
      await type(field(page, "Y1"), "-0,2");
      check(`${name}: in a curve value a comma is the decimal, and the CSS has a point`, (await css(page)).replace(/\s+/g, " ").trim() === "cubic-bezier(0.25, -0.2, 0.5, 1)", await css(page));
      const example = await page.locator("main").innerText();
      check(`${name}: the Room example keeps its times`, /Next meeting 14:00/.test(example) && /10:00 to 10:30/.test(example));

      await button(page, "Save this curve").click();
      const before = await page.evaluate(() => JSON.stringify(localStorage));
      await page.reload({ waitUntil: "networkidle" });
      check(`${name}: what is kept is plain numbers, the same after a reload`, (await page.evaluate(() => JSON.stringify(localStorage))) === before && before.includes('\\"duration\\":1200') && (await button(page, "Saved as Curve 1").count()) === 1, before);
      check(`${name}: no console errors`, errors.length === 0, errors.join(" | "));
    });
  }
}

export async function motionTunerWorkbenchChecks(browser, url, { check, withPage }) {
  await firstVisitChecks(browser, url, { check, withPage });
  await keepChecks(browser, url, { check, withPage });
  await typedNumberChecks(browser, url, { check, withPage });

  const open = ({ example = false, ...options }, fn) =>
    withPage(browser, { viewport: LAYOUTS[1][1], ...options }, async (page, errors) => {
      await page.goto(`${url}/prototypes/motion-tuner`, { waitUntil: "networkidle" });
      // A phone shows the example first; these look at the graph.
      if (!example && page.viewportSize().width < 672) await showCurve(page);
      await fn(page, errors);
    });

  // The two layouts don't depend on time, so they run side by side.
  await Promise.all(LAYOUTS.map(([label, viewport]) => {
    const name = `motion-tuner ${label}`;
    return open({ viewport, hasTouch: label === "mobile", permissions: ["clipboard-read", "clipboard-write"] }, async (page, errors) => {
      const graph = await page.locator("[data-curve=current]").evaluate((el) => {
        const r = el.closest("[class*='container-type']").parentElement.getBoundingClientRect();
        return { width: r.width, height: r.height };
      });
      check(`${name}: the graph is large`, graph.width >= (label === "mobile" ? 340 : 600) && graph.height >= 350, JSON.stringify(graph));

      // Down the left edge a handle comes closest to them; held, it is at its largest.
      const covered = [];
      let tried = 0;
      for (const n of [1, 2]) {
        for (const y of [-0.1, 0, 0.15, 0.9, 1, 1.1]) {
          await drag(page, n, [0, y]);
          await handle(page, n).hover();
          await page.mouse.down();
          await page.waitForTimeout(200);
          const dot = await handle(page, n).locator("span").first().boundingBox();
          await page.mouse.up();
          for (const word of ["start", "end"]) {
            const box = await page.getByText(word, { exact: true }).filter({ visible: true }).boundingBox();
            tried++;
            if (dot.x < box.x + box.width && box.x < dot.x + dot.width && dot.y < box.y + box.height && box.y < dot.y + dot.height) covered.push(`${n} at ${y} on ${word}`);
          }
        }
        // Apart again, so that the next drag takes the handle it means.
        await drag(page, n, [0.6, n === 1 ? 0.2 : 0.8]);
      }
      check(`${name}: no handle covers "start" or "end"`, tried === 24 && covered.length === 0, covered.join("; "));

      // Values, each changed from a different place.
      const agrees = async (what) => {
        const all = await readings(page);
        check(`${name}: graph, numbers, preview and CSS agree after ${what}`, all.agree, JSON.stringify(all));
        return all;
      };
      await drag(page, 1, [0.8, 0.2]);
      await drag(page, 2, [0.3, 1.3]);
      await openControls(page);
      const { fields } = await agrees("dragging both handles");
      check(`${name}: a handle goes where it is dragged`, fields.every((n, i) => Math.abs(n - [0.8, 0.2, 0.3, 1.3][i]) <= 0.02), fields.join());

      await field(page, "X1").fill("0.123");
      await field(page, "Y2").fill("-0.25");
      await page.keyboard.press("Enter");
      const typed = (await agrees("typing")).fields;
      check(`${name}: a typed value is kept to three decimals`, typed[0] === 0.123 && typed[3] === -0.25, typed.join());
      await field(page, "X1").focus();
      for (const key of ["ArrowUp", "Shift+ArrowUp", "Alt+ArrowUp"]) await page.keyboard.press(key);
      check(`${name}: arrow keys nudge by 0.01, 0.1 and 0.001`, (await field(page, "X1").inputValue()) === "0.234", await field(page, "X1").inputValue());
      await button(page, "Decrease X1").click();
      check(`${name}: the minus button nudges by 0.01`, (await field(page, "X1").inputValue()) === "0.224");
      await field(page, "X2").fill("7");
      await field(page, "Y1").focus();
      check(`${name}: an x beyond 1 is put right on leaving the field`, (await field(page, "X2").inputValue()) === "1.00");
      await field(page, "X2").fill("abc");
      await field(page, "Y1").focus();
      check(`${name}: text that isn't a number changes nothing`, (await field(page, "X2").inputValue()) === "1.00");
      await handle(page, 1).focus();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Shift+ArrowDown");
      await agrees("moving a handle with the keyboard");
      check(`${name}: the keyboard moved the handle`, (await field(page, "X1").inputValue()) === "0.234");

      await field(page, "Duration").fill("1234");
      await agrees("typing a duration");
      await button(page, "Out back").click();
      await agrees("choosing a preset");
      check(`${name}: the chosen preset is marked`, (await button(page, "Out back").getAttribute("aria-pressed")) === "true");

      // Copy.
      await button(page, "Copy").click();
      const copied = page.getByRole("status").getByText("Copied", { exact: true });
      await copied.waitFor();
      const [clipboard, shown] = [await page.evaluate(() => navigator.clipboard.readText()), await css(page)];
      const flat = (text) => text.replace(/\s+/g, " ").trim();
      check(`${name}: Copy says so, and copies what is shown`, flat(clipboard) === flat(shown) && clipboard === "cubic-bezier(0.175, 0.885, 0.32, 1.275)", clipboard);
      await button(page, "Out expo").click();
      check(`${name}: "Copied" goes when the CSS changes`, (await copied.count()) === 0);

      // Compare.
      const compared = page.locator("[data-preview=compared]");
      check(`${name}: nothing is compared at first`, (await compared.count()) === 0);
      await button(page, "Pin this one").click();
      await button(page, "Linear").click();
      await compared.waitFor();
      const pair = await page.evaluate(() => {
        const animations = ["current", "compared"].map((which) => document.querySelector(`[data-preview=${which}]`).getAnimations()[0]);
        const curves = ["current", "compared"].map((which) => document.querySelector(`[data-curve=${which}]`)?.getAttribute("d"));
        return { times: animations.map((a) => a.currentTime), easings: animations.map((a) => a.effect.getTiming().easing), curves };
      });
      check(`${name}: both curves are drawn, and both objects run on one clock`, Math.abs(pair.times[0] - pair.times[1]) < 1 && pair.easings[1] === "cubic-bezier(0.16, 1, 0.3, 1)" && pair.curves[1] === "M 0 1 C 0.16 0, 0.3 0, 1 0" && pair.curves[0] !== pair.curves[1], JSON.stringify(pair));
      if (label === "mobile") {
        await page.waitForTimeout(400);
        const layout = await page.evaluate(() => {
          const bar = document.querySelector("main button[aria-expanded]").getBoundingClientRect().top;
          return [...document.querySelectorAll("[data-preview]")].every((el) => el.getBoundingClientRect().bottom <= bar);
        });
        check(`${name}: both objects stay visible above the open drawer`, layout);
        const heights = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
        check(`${name}: the page itself doesn't scroll with the drawer open`, heights[0] <= heights[1], heights.join());
      }
      await button(page, "Swap").click();
      check(`${name}: Swap trades the two curves`, (await saved(page)).curve[0] === 0.16 && (await page.getByLabel("Compare with").filter({ visible: true }).inputValue()) === "linear");
      await agrees("swapping");
      await page.reload({ waitUntil: "networkidle" });
      check(`${name}: the comparison is kept across a reload`, (await compared.count()) === 1);
      await button(page, "Reset").click();
      await compared.waitFor({ state: "detached" });
      check(`${name}: Reset ends the comparison too`, true);
      check(`${name}: no console errors`, errors.length === 0, errors.join(" | "));
    });
  }));

  // Phones, comparing, with the controls open: the graph is still the largest thing.
  await Promise.all([[320, 568, 160], [360, 640, 200], [375, 553, 160], [390, 664, 200], [375, 740, 200]].map(([width, height, least]) =>
    open({ viewport: { width, height }, hasTouch: true, isMobile: true }, async (page) => {
      const name = `motion-tuner ${width}×${height}, comparing, controls open`;
      await openControls(page);
      await button(page, "Pin this one").click();
      await button(page, "Linear").click();
      await page.waitForTimeout(400);
      const seen = await page.evaluate(() => {
        const box = (el) => el.getBoundingClientRect();
        const bar = box(document.querySelector("main button[aria-expanded]")).top;
        const graph = box(document.querySelector("[data-playhead]").closest("[class*='container-type']").parentElement);
        const objects = [...document.querySelectorAll("[data-preview]")].map(box);
        const root = document.documentElement;
        return {
          graph: Math.round(graph.height), track: Math.max(...objects.map((o) => o.bottom)) - Math.min(...objects.map((o) => o.top)),
          onScreen: graph.top >= 0 && objects.length === 2 && objects.every((o) => o.bottom <= bar),
          fits: root.scrollWidth <= innerWidth && root.scrollHeight <= innerHeight,
          // Safari zooms in on a smaller field, which moves the page.
          fieldFont: Math.min(...[...document.querySelectorAll("[role=spinbutton], select")].map((el) => parseFloat(getComputedStyle(el).fontSize))),
        };
      });
      check(`${name}: the graph is at least ${least}px tall, and with both objects on screen`, seen.graph >= least && seen.graph > seen.track * 2 && seen.onScreen, JSON.stringify(seen));
      check(`${name}: the page itself scrolls neither way`, seen.fits, JSON.stringify(seen));
      check(`${name}: fields are 16px or larger`, seen.fieldFont >= 16, String(seen.fieldFont));
      const sizes = await page.locator("[role=spinbutton]:visible, button:visible, [aria-label^='Handle ']").evaluateAll((all) =>
        all.filter((el) => !el.closest("[inert]")).map((el) => el.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length);
      check(`${name}: controls are at least 44px`, sizes === 0, String(sizes));
    }),
  ));

  // The rest measures running animations or uses the one clipboard: one at a time.
  // Playback, on a long run so there is time to look.
  await open({}, async (page) => {
    await field(page, "Duration").fill("3000");
    await button(page, "Out quart").click();
    await button(page, "Replay").click();
    await page.waitForTimeout(500);
    await button(page, "Pause").click();
    const held = await preview(page);
    await page.waitForTimeout(300);
    const still = await preview(page);
    check("motion-tuner: Pause holds the object where it is", held.state === "paused" && held.object === still.object && held.time > 0.05 && held.time < 0.6, JSON.stringify([held, still]));
    check("motion-tuner: the dot on the graph is at the object's time and progress", Math.abs(held.dotX - held.time) < 0.005 && Math.abs(held.dotY - held.object) < 0.005, JSON.stringify(held));

    await button(page, "Linear").click();
    const bent = await preview(page);
    check("motion-tuner: while paused, a new curve moves the object and stays paused", bent.state === "paused" && Math.abs(bent.time - held.time) < 0.001 && Math.abs(bent.object - bent.time) < 0.005 && bent.object < held.object, JSON.stringify(bent));

    await button(page, "Play").click();
    await page.waitForTimeout(200);
    const resumed = await preview(page);
    check("motion-tuner: Play continues from the pause", resumed.state === "running" && resumed.time > held.time && resumed.time < held.time + 0.3, JSON.stringify(resumed));
    await button(page, "Pause").click();
    await button(page, "Replay").click();
    const replayed = await preview(page);
    check("motion-tuner: Replay starts again, from a pause too", replayed.state === "running" && replayed.time < held.time, JSON.stringify(replayed));

    await field(page, "Duration").fill("200");
    await button(page, "Play").waitFor();
    check("motion-tuner: at the end the button is Play again, and the object has arrived", Math.abs((await preview(page)).object - 1) < 0.001);
    await field(page, "Duration").fill("2000");
    await page.waitForTimeout(500);
    await button(page, "Pause").click();
    await button(page, "Replay").click();
    for (let i = 0; i < 9; i++) await button(page, i % 2 ? "Play" : "Pause").click();
    check("motion-tuner: button and animation agree after pressing fast", (await preview(page)).state === "paused" && (await button(page, "Play").count()) === 1);
  });

  // Touch, on a phone with the controls open.
  await open({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }, async (page) => {
    await openControls(page);
    const touch = await touchscreen(page);
    await page.evaluate(() => {
      window.pointers = [];
      for (const type of ["pointerdown", "pointercancel"]) document.addEventListener(type, (e) => window.pointers.push(`${type} ${e.pointerType}`), true);
    });
    await field(page, "Duration").fill("3000");
    const point = await plotOf(page);
    const start = await scrolled(page);
    // Mostly up and down: the direction a browser would take for scrolling.
    for (const [n, from, to] of [[1, [0.25, 1], [0.35, -0.2]], [2, [0.5, 1], [0.7, 0.1]]]) {
      await touch(point(...from), point(...to));
      const all = await readings(page);
      const [x, y] = all.fields.slice(n * 2 - 2);
      check(`motion-tuner touch: handle ${n} follows a finger`, Math.abs(x - to[0]) <= 0.02 && Math.abs(y - to[1]) <= 0.02, all.fields.join());
      check(`motion-tuner touch: graph, numbers, preview and CSS agree after dragging handle ${n}`, all.agree, JSON.stringify(all));
    }
    const pointers = await page.evaluate(() => window.pointers.join());
    check("motion-tuner touch: the drags were touch, and the browser took none of them for a scroll", pointers === "pointerdown touch,pointerdown touch", pointers);
    check("motion-tuner touch: dragging a handle scrolls nothing", JSON.stringify(await scrolled(page)) === JSON.stringify(start));

    await button(page, "Replay").click();
    await page.waitForTimeout(300);
    await touch(point(0.7, 0.1), point(0.6, 0.6), { release: false });
    const during = await preview(page);
    check("motion-tuner touch: object and dot stay together while a finger drags", during.state === "running" && Math.abs(during.dotX - during.time) < 0.005 && Math.abs(during.dotY - during.object) < 0.005, JSON.stringify(during));
    await page.evaluate(() => document.activeElement?.blur());
  });

  await open({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }, async (page) => {
    await openControls(page);
    const touch = await touchscreen(page);
    const heading = await page.getByRole("heading", { name: "Pick a feel" }).filter({ visible: true }).boundingBox();
    await touch({ x: heading.x + 20, y: heading.y + 8 }, { x: heading.x + 20, y: heading.y - 100 });
    await page.waitForTimeout(300);
    const after = await scrolled(page);
    check("motion-tuner touch: a swipe on the controls scrolls them, and only them", after.controls > 50 && after.stage === 0 && after.page === 0, JSON.stringify(after));
  });

  // Sideways, the stage is too short for everything and scrolls: outside the handles only.
  await open({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true }, async (page) => {
    await openControls(page);
    const font = await field(page, "X1").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    check("motion-tuner 667×375: fields are 16px or larger", font >= 16, String(font));
    const touch = await touchscreen(page);
    const at = async (x, y) => (await plotOf(page))(x, y);
    const onHandle = await at(0.5, 1);
    await touch(onHandle, { x: onHandle.x, y: onHandle.y - 25 });
    await page.waitForTimeout(300);
    const held = await scrolled(page);
    const outside = await at(0.8, 0.6);
    await touch(outside, { x: outside.x, y: outside.y - 60 });
    await page.waitForTimeout(300);
    const swiped = await scrolled(page);
    check("motion-tuner touch: on a stage that scrolls, a swipe scrolls it from the graph but not from a handle", held.stage === 0 && swiped.stage > 10 && swiped.page === 0, JSON.stringify([held, swiped]));
  });

  // While a handle is held and moving, the object keeps moving; then the final curve plays whole.
  await open({}, async (page) => {
    await field(page, "Duration").fill("1000");
    await page.waitForTimeout(1500);
    await drag(page, 1, [0.5, 0.5], { release: false });
    const spots = new Set();
    const at = await handle(page, 1).boundingBox();
    for (let i = 0; i < 20; i++) {
      await page.mouse.move(at.x + 22 + i * 4, at.y + 22);
      await page.waitForTimeout(25);
      spots.add((await preview(page)).object.toFixed(2));
    }
    await page.mouse.up();
    check("motion-tuner: the object keeps moving during a drag", spots.size >= 5, [...spots].join());
    const replayed = await page
      .waitForFunction(() => {
        const [animation] = document.querySelector("[data-preview=current]").getAnimations();
        return animation.playState === "running" && animation.currentTime < 250;
      }, null, { timeout: 1000 })
      .then(() => true, () => false);
    check("motion-tuner: the final curve plays from the start after a drag", replayed);
  });

  // The examples: the same movement on something recognisable. The room card's bar crosses the whole card.
  const card = (page) => page.locator("[data-example] button");
  const near = (a, b) => Math.abs(a - b) < 0.02;
  const slow = async (page, preset = "Linear") => {
    await button(page, preset).click();
    await field(page, "Duration").fill("1000");
    await page.waitForTimeout(3000); // played, a moment open, and closed again
  };
  await Promise.all([
    open({}, async (page) => {
      await slow(page);
      check("motion-tuner example: after it is played it closes again", near((await part(page)).open, 0), JSON.stringify(await part(page)));
      const before = await card(page).boundingBox();
      await card(page).hover();
      await page.waitForTimeout(500);
      const inside = await part(page);
      const [dot] = [await preview(page)];
      check("motion-tuner example: pointing opens it on the tuned curve and duration", inside.open > 0.2 && inside.open < 0.95 && inside.easing === "cubic-bezier(0, 0, 1, 1)" && inside.duration === 1000, JSON.stringify(inside));
      check("motion-tuner example: the dot on the graph runs with it", dot.state === "running" && dot.time > 0.2, JSON.stringify(dot));
      await page.mouse.move(5, 300);
      const turned = await part(page);
      await page.waitForTimeout(150);
      const back = await part(page);
      check("motion-tuner example: leaving halfway turns round from where it is", turned.open > 0.3 && turned.open < 0.98 && back.open < turned.open && back.open > 0.02, JSON.stringify([inside, turned, back]));
      await page.waitForTimeout(1100);
      check("motion-tuner example: and it closes completely", near((await part(page)).open, 0));

      await card(page).hover();
      await page.waitForTimeout(1200);
      const after = await card(page).boundingBox();
      check("motion-tuner example: what listens to the pointer doesn't move", JSON.stringify(before) === JSON.stringify(after) && near((await part(page)).open, 1), JSON.stringify([before, after]));
      await card(page).click();
      check("motion-tuner example: pressing does its action", (await card(page).getAttribute("aria-pressed")) === "true" && (await card(page).innerText()).includes("Booked"));
      await page.mouse.move(5, 300);
      await page.waitForTimeout(1200);
      check("motion-tuner example: leaving makes it ready to try again", (await card(page).getAttribute("aria-pressed")) === "false" && near((await part(page)).open, 0));

      await button(page, "Task").focus();
      await page.keyboard.press("Tab");
      await page.waitForTimeout(500);
      const focused = await part(page);
      await page.waitForTimeout(700);
      check("motion-tuner example: Tab opens it on the tuned curve", focused.open > 0.2 && focused.open < 0.95 && focused.easing === "cubic-bezier(0, 0, 1, 1)" && near((await part(page)).open, 1), JSON.stringify(focused));
      await page.keyboard.press("Space");
      check("motion-tuner example: Space presses it", (await card(page).getAttribute("aria-pressed")) === "true");
      await page.keyboard.press("Tab");
      await page.waitForTimeout(1200);
      check("motion-tuner example: Tab away closes it", near((await part(page)).open, 0) && (await card(page).getAttribute("aria-pressed")) === "false");
    }),
    open({}, async (page) => {
      await slow(page);
      await field(page, "Duration").fill("3000");
      await button(page, "Replay").click();
      await page.waitForTimeout(700);
      await button(page, "Pause").click();
      const [held, object] = [await part(page), await preview(page)];
      check("motion-tuner example: Pause holds it with the object, at the same progress", object.state === "paused" && near(held.open, object.object) && held.open > 0.05, JSON.stringify([held, object]));
      await button(page, "Out expo").click();
      const [bent, moved] = [await part(page), await preview(page)];
      check("motion-tuner example: while paused, a new curve moves it too", near(bent.open, moved.object) && bent.open > held.open + 0.1, JSON.stringify([bent, moved]));
    }),
    open({}, async (page) => {
      await slow(page);
      await button(page, "Pin this one").click();
      await button(page, "Out expo").click();
      await page.waitForTimeout(3000);
      await card(page).hover();
      await page.waitForTimeout(350);
      const [one, two] = await Promise.all([part(page, 0), part(page, 1)]);
      check("motion-tuner example: comparing, both copies answer, each on its own curve", one.easing === "cubic-bezier(0.16, 1, 0.3, 1)" && two.easing === "cubic-bezier(0, 0, 1, 1)" && one.open > two.open + 0.1, JSON.stringify([one, two]));
      for (const [name, words] of [["Stock", "Received"], ["Task", "Done"]]) {
        await button(page, name).click();
        await card(page).click();
        check(`motion-tuner example: ${name} answers a press`, (await card(page).innerText()).includes(words), await card(page).innerText());
      }
    }),
    open({ example: true, viewport: LAYOUTS[0][1], hasTouch: true, isMobile: true }, async (page) => {
      await page.waitForTimeout(3000);
      const box = await card(page).boundingBox();
      check("motion-tuner example, phone: it is what a phone shows first, 44px or taller", box.height >= 44 && box.width >= 300 && !(await page.locator("[data-curve=current]").isVisible()));
      await card(page).tap();
      await page.waitForTimeout(1000);
      check("motion-tuner example, phone: a tap opens it and does its action, and it stays", near((await part(page)).open, 1) && (await card(page).getAttribute("aria-pressed")) === "true");
      await card(page).tap();
      await page.waitForTimeout(1000);
      check("motion-tuner example, phone: another tap goes back", near((await part(page)).open, 0) && (await card(page).getAttribute("aria-pressed")) === "false");
    }),
    open({ reducedMotion: "reduce" }, async (page) => {
      await card(page).hover();
      const at = await part(page);
      await page.mouse.move(5, 300);
      const away = await part(page);
      check("motion-tuner example: reduced motion opens and closes it at once", near(at.open, 1) && at.easing === null && near(away.open, 0) && away.easing === null, JSON.stringify([at, away]));
      await button(page, "Play").click();
      await page.waitForTimeout(100);
      check("motion-tuner example: reduced motion still plays it on Play", (await part(page)).easing !== null);
    }),
  ]);

  await open({ reducedMotion: "reduce" }, async (page) => {
    await drag(page, 2, [0.4, 0.9]);
    const rest = await preview(page);
    check("motion-tuner: reduced motion doesn't animate a change", rest.state !== "running" && Math.abs(rest.object - 1) < 0.001, JSON.stringify(rest));
    await button(page, "Play").click();
    check("motion-tuner: reduced motion still animates on Play", (await preview(page)).state === "running");
  });

  // A plain-HTTP address has no clipboard API; and a browser can refuse both ways.
  for (const [what, refuse, message] of [["without the clipboard API", false, "Copied"], ["when copying is refused", true, "Couldn't copy. Select the text instead."]]) {
    await withPage(browser, { viewport: LAYOUTS[1][1] }, async (page) => {
      await page.addInitScript((refuse) => {
        Object.defineProperty(navigator, "clipboard", { value: undefined });
        const original = document.execCommand.bind(document);
        document.execCommand = (command) => {
          window.copiedText = document.activeElement.value;
          return refuse ? false : original(command);
        };
      }, refuse);
      await page.goto(`${url}/prototypes/motion-tuner`, { waitUntil: "networkidle" });
      await button(page, "Copy").click();
      const said = await page.getByRole("status").getByText(message, { exact: true }).waitFor({ timeout: 2000 }).then(() => true, () => false);
      check(`motion-tuner: ${what}, Copy says "${message}"`, said && (await page.evaluate(() => window.copiedText)) === (await css(page)));
    });
  }
}

async function main() {
  const { chromium } = await import("playwright");
  const { startGatedServer } = await import("./server.mjs");
  const at = process.argv.indexOf("--url");
  const running = at === -1 ? await startGatedServer({ root: path.resolve(import.meta.dirname, "../.."), port: 3130 }) : { url: process.argv[at + 1] };
  const browser = await chromium.launch();
  const results = [];
  const check = (name, ok, detail = "") => {
    results.push(Boolean(ok));
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail && !ok ? `  (${detail})` : ""}`);
  };
  const withPage = async (browser, options, fn) => {
    const context = await browser.newContext(options);
    if (running.cookie) await context.addCookies([running.cookie]);
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.setDefaultNavigationTimeout(30_000);
    // The dev server's own badge covers the mobile Controls button.
    if (!running.server) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none}</style>")));
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    try {
      await fn(page, errors);
    } finally {
      await context.close();
    }
  };
  try {
    await motionTunerWorkbenchChecks(browser, running.url, { check, withPage });
  } finally {
    await browser.close();
    running.server?.kill();
  }
  const failed = results.filter((ok) => !ok).length;
  console.log(`\nmotion-tuner checks ${failed ? "FAILED" : "passed"}: ${results.length - failed}/${results.length}`);
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
