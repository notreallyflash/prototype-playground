#!/usr/bin/env node
// Browser checks against a production build (Playwright, headless Chromium).
//
//   npm run check:ui                 build, then check
//   npm run check:ui -- --no-build   reuse the existing .next build
//   npm run check:ui -- --port 3110
//
// Platform checks run for every prototype; Field Notes identity checks
// (scripts/lib/identity-checks.mjs) run on the shared pages; Motion Tuner
// and Stockroom (scripts/lib/stockroom-checks.mjs) checks run when they
// exist. Prints one PASS/FAIL line per check and exits 1 on any failure.
// Record the summary line in ROADMAP.md when it is used as evidence.
//
// The server runs with the access gate on, as in production, with throwaway
// secrets. Pages are visited signed in unless a check says otherwise.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { ROOT, discover, failOnDiscoveryErrors, parseArgs } from "./lib/prototypes.mjs";
import { galleryChecks } from "./lib/gallery-checks.mjs";
import { galleryLinkChecks } from "./lib/gallery-link-checks.mjs";
import { identityChecks } from "./lib/identity-checks.mjs";
import { lanChecks } from "./lib/lan-checks.mjs";
import { meetingRoomChecks } from "./lib/meeting-room-checks.mjs";
import { motionTunerWorkbenchChecks } from "./lib/motion-tuner-checks.mjs";
import { nightwireChecks } from "./lib/nightwire-checks.mjs";
import { nightwireDailyChecks } from "./lib/nightwire-daily-checks.mjs";
import { nightwireTunerChecks } from "./lib/nightwire-tuner-checks.mjs";
import { startGatedServer } from "./lib/server.mjs";
import { stockroomChecks } from "./lib/stockroom-checks.mjs";
import { typeThroughTransitions } from "./lib/view-transition-checks.mjs";

const MOBILE = { width: 375, height: 740 };
const DESKTOP = { width: 1280, height: 800 };
const STORAGE_KEY = "trail:motion-tuner:settings";

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok) });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail && !ok ? `  (${detail})` : ""}`);
}

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");


/** Visible interactive elements smaller than 44×44px. */
function smallTargets(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("button, a, input, [role=slider]")]
      // Links inside a sentence of running text (data-prose) are exempt, as
      // in WCAG 2.5.8: a 44px box would break the line spacing.
      .filter((el) => el.checkVisibility() && !el.closest("[inert]") && !el.closest("[data-prose]"))
      .map((el) => {
        const r = el.getBoundingClientRect();
        const name = (el.getAttribute("aria-label") || el.textContent || el.tagName).trim();
        return { name: name.slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
      })
      // Slider thumbs are tiny by design; the slider's control fills its 44px
      // row, which motionTunerChecks proves by pressing off the track.
      .filter((t) => t.w > 0 && (t.w < 44 || t.h < 44) && t.name !== "INPUT"),
  );
}

/**
 * Clicks the first tag chip and reports whether a view transition ran:
 * "animated", "skipped" (startViewTransition not called) or "none".
 */
function clickTagAndWatchTransition(page) {
  return page.evaluate(async () => {
    if (typeof document.startViewTransition !== "function") return "unsupported";
    const original = document.startViewTransition.bind(document);
    let transition = null;
    document.startViewTransition = (cb) => (transition = original(cb));
    document.querySelector('[aria-label="Filter by tag"] button')?.click();
    await new Promise((r) => setTimeout(r, 50));
    if (!transition) return "skipped";
    await Promise.race([transition.ready, new Promise((r) => setTimeout(r, 3000))]);
    const running = document
      .getAnimations()
      .some((a) => String(a.effect?.pseudoElement ?? "").startsWith("::view-transition"));
    await transition.finished.catch(() => {});
    return running ? "animated" : "none";
  });
}

/** Visible width of the button and of its widest text span (sr-only ≈ 1px). */
function labelWidths(locator) {
  return locator.evaluate((el) => ({
    button: Math.round(el.getBoundingClientRect().width),
    text: Math.max(0, ...[...el.querySelectorAll("span")].map((s) => s.getBoundingClientRect().width)),
  }));
}

/**
 * Does the button's text label actually show up on screen? Screenshots the
 * button, hides its text with `visibility: hidden` (layout unchanged), then
 * screenshots it again. Identical pixels mean no visible text. This catches
 * clipping or sizing bugs that DOM text or width checks miss.
 */
async function labelIsRendered(page, locator) {
  await page.mouse.move(0, 0); // no hover styles
  // Hold the element itself: hiding the text also removes the accessible
  // name, so a role-and-name locator would stop matching halfway through.
  const button = await locator.elementHandle();
  await button.evaluate((el) => el.blur());
  const before = await button.screenshot();
  await button.evaluate((el) =>
    el.querySelectorAll("span").forEach((s) => s.style.setProperty("visibility", "hidden")),
  );
  const after = await button.screenshot();
  await button.evaluate((el) =>
    el.querySelectorAll("span").forEach((s) => s.style.removeProperty("visibility")),
  );
  await button.dispose();
  return !before.equals(after);
}

/** Checks a button is icon-only (mobile) or labelled (desktop), by rendering. */
async function checkIconOnly(page, locator, name, expectIconOnly) {
  const widths = await labelWidths(locator);
  const rendered = await labelIsRendered(page, locator);
  check(
    `${name} is ${expectIconOnly ? "icon-only (no text rendered)" : "labelled (text rendered)"}`,
    expectIconOnly ? !rendered && widths.button <= 48 && widths.text <= 1 : rendered && widths.text > 1,
    JSON.stringify({ ...widths, rendered }),
  );
}

const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const isDark = (page) => page.evaluate(() => document.documentElement.classList.contains("dark"));

/** Set once the server is up: a session cookie for signed-in pages. */
let session;

async function withPage(browser, { signedOut = false, ...options }, fn) {
  const context = await browser.newContext(options);
  if (!signedOut) await context.addCookies([session]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  try {
    await fn(page, errors);
  } finally {
    await context.close();
  }
}

/** The sign-in page, signed out, as a visitor first sees Trail. */
async function signInChecks(browser, url) {
  for (const [label, viewport] of [["mobile", MOBILE], ["desktop", DESKTOP]]) {
    await withPage(browser, { viewport, hasTouch: label === "mobile", signedOut: true }, async (page, errors) => {
      const res = await page.goto(url, { waitUntil: "networkidle" });
      check(`${label}: signed out, / shows the sign-in page`, res?.ok() && new URL(page.url()).pathname === "/login", page.url());
      check(`${label}: sign-in has no horizontal overflow`, await noOverflow(page));
      const small = await smallTargets(page);
      check(`${label}: sign-in tap targets ≥ 44px`, small.length === 0, JSON.stringify(small));
      check(`${label}: sign-in password field is labelled`, (await page.getByLabel("Password").count()) === 1);
      await page.getByLabel("Password").fill("not-the-password");
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.waitForURL(/error=invalid/);
      // By id: Next's route announcer also has role="alert".
      const alert = page.locator("#login-error[role=alert]");
      check(`${label}: a wrong password shows an alert`, (await alert.count()) === 1 && /isn't right/.test(await alert.innerText()));
      check(`${label}: sign-in has no console errors`, errors.length === 0, errors.join(" | "));
    });
  }
}

async function platformChecks(browser, url, prototypes) {
  // Public prototypes are checked at both addresses.
  const pages = prototypes.flatMap(({ slug, metadata }) =>
    (metadata.public ? [`/prototypes/${slug}`, `/p/${slug}`] : [`/prototypes/${slug}`]).map((path) => ({
      path,
      title: metadata.title,
    })),
  );
  for (const [label, viewport] of [["mobile", MOBILE], ["desktop", DESKTOP]]) {
    await withPage(browser, { viewport, hasTouch: label === "mobile" }, async (page, errors) => {
      await page.goto(url, { waitUntil: "networkidle" });
      check(`${label}: dark theme by default`, await isDark(page));
      check(`${label}: gallery has no horizontal overflow`, await noOverflow(page));
      const small = await smallTargets(page);
      check(`${label}: gallery tap targets ≥ 44px`, small.length === 0, JSON.stringify(small));

      for (const { path, title } of pages) {
        const res = await page.goto(`${url}${path}`, { waitUntil: "networkidle" });
        check(`${label}: ${path} loads`, res?.ok(), String(res?.status()));
        check(`${label}: ${path} has no horizontal overflow`, await noOverflow(page));
        const smallP = await smallTargets(page);
        check(`${label}: ${path} tap targets ≥ 44px`, smallP.length === 0, JSON.stringify(smallP));
        // The page's one h1 is in the prototype itself, so the public page
        // (which has no header) has it too. getByRole skips aria-hidden.
        const h1 = await page.getByRole("heading", { level: 1 }).allInnerTexts();
        check(`${label}: ${path} has one h1, "${title}", for screen readers`, h1.length === 1 && h1[0] === title, JSON.stringify(h1));
      }
      // Each prototype's HOW_IT_WORKS.md, opened from the prototype's header.
      for (const { slug, metadata } of prototypes) {
        await page.goto(`${url}/prototypes/${slug}`, { waitUntil: "networkidle" });
        await page.getByRole("link", { name: `${metadata.title} How it works` }).click();
        await page.waitForURL(`${url}/how-it-works/${slug}`);
        const path = `/how-it-works/${slug}`;
        const h1 = await page.getByRole("heading", { level: 1 }).allInnerTexts();
        check(`${label}: ${path} opens from the prototype's header, with one h1, "${metadata.title}"`, h1.length === 1 && h1[0] === metadata.title, JSON.stringify(h1));
        check(`${label}: ${path} shows the document's sections`, (await page.getByRole("heading", { level: 2, name: "What It Does" }).count()) === 1);
        check(`${label}: ${path} has no horizontal overflow`, await noOverflow(page));
        const smallD = await smallTargets(page);
        check(`${label}: ${path} tap targets ≥ 44px`, smallD.length === 0, JSON.stringify(smallD));
        // Diagrams scroll inside their own box, which the keyboard can reach.
        const boxes = await page.locator("article pre").evaluateAll((list) =>
          list.map((el) => ({ fits: el.scrollWidth <= el.clientWidth, reachable: el.tabIndex === 0 && Boolean(el.getAttribute("aria-label")), lines: el.textContent.split("\n").length, height: el.clientHeight })),
        );
        check(`${label}: ${path} diagrams keep their lines and can be scrolled from the keyboard`, boxes.length > 0 && boxes.every((b) => b.reachable && b.height >= b.lines * 16), JSON.stringify(boxes));
        // Lines join only if every symbol is as wide as the letters and as tall as the row, whatever fonts the device has.
        const cells = await page.locator("article pre code").evaluateAll((list) =>
          list.flatMap((code) => {
            const ruler = code.appendChild(Object.assign(document.createElement("span"), { textContent: "a".repeat(100) }));
            const letter = ruler.getBoundingClientRect().width / 100;
            ruler.remove();
            const row = parseFloat(getComputedStyle(code).lineHeight);
            return [...code.querySelectorAll("[data-cell]")].map((el) => {
              const box = el.getBoundingClientRect();
              return Math.abs(box.width - letter * el.textContent.length) < 0.1 && Math.abs(box.height - row) < 0.1;
            });
          }),
        );
        check(`${label}: ${path} diagram symbols fill their place, so lines join`, cells.length > 0 && cells.every(Boolean), `${cells.filter((fits) => !fits).length} of ${cells.length} don't`);
        await page.getByRole("link", { name: `Back to ${metadata.title}` }).click();
        await page.waitForURL(`${url}/prototypes/${slug}`);
        check(`${label}: ${path} links back to the prototype`, true);
      }
      check(`${label}: no console errors`, errors.length === 0, errors.join(" | "));
    });
  }

  // Documentation is for signed-in visitors: signed out, it is the sign-in page.
  await withPage(browser, { signedOut: true }, async (page) => {
    for (const slug of [...prototypes.map((p) => p.slug), "does-not-exist"]) {
      await page.goto(`${url}/how-it-works/${slug}`);
      const at = new URL(page.url());
      check(`documentation: signed out, /how-it-works/${slug} goes to sign-in`, at.pathname === "/login" && at.searchParams.get("next") === `/how-it-works/${slug}`, page.url());
    }
  });

  // Theme selector: Light / Dark / System
  await withPage(browser, { viewport: DESKTOP, colorScheme: "light" }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const theme = page.getByRole("group", { name: "Theme" });
    const pressedName = async () => {
      const pressed = theme.getByRole("button", { pressed: true });
      return (await pressed.count()) === 1 ? pressed.getAttribute("aria-label") : null;
    };
    // Semantics come from the accessibility tree, not from attributes alone.
    const semantics = await theme.evaluate((group) => {
      const children = [...group.children];
      return {
        role: group.getAttribute("role"),
        radios: group.querySelectorAll('[role="radio"], [role="radiogroup"], input[type="radio"]').length,
        nativeButtons: children.every((c) => c.tagName === "BUTTON" && !c.hasAttribute("role")),
        pressedAttrs: children.map((c) => c.getAttribute("aria-pressed")),
        checkedAttrs: children.filter((c) => c.hasAttribute("aria-checked")).length,
      };
    });
    check(
      "theme: a group of native buttons with aria-pressed, no radio roles",
      semantics.role === "group" &&
        semantics.radios === 0 &&
        semantics.checkedAttrs === 0 &&
        semantics.nativeButtons &&
        semantics.pressedAttrs.every((v) => v === "true" || v === "false"),
      JSON.stringify(semantics),
    );
    check("theme: no radio roles anywhere on the page", (await page.getByRole("radio").count()) === 0);
    check("theme: selector offers Light, Dark, System", (await theme.getByRole("button").count()) === 3);
    check("theme: exactly one button pressed, Dark by default", (await pressedName()) === "Dark");
    await theme.getByRole("button", { name: "Light" }).click();
    check("theme: Light applies", !(await isDark(page)));
    check("theme: pressing Light moves the pressed state", (await pressedName()) === "Light");
    await theme.getByRole("button", { name: "System" }).click();
    check("theme: System follows a light OS setting", !(await isDark(page)));
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForTimeout(100);
    check("theme: System follows a dark OS setting", await isDark(page));
    await page.reload({ waitUntil: "networkidle" });
    check("theme: System choice persists, and only System is pressed", (await pressedName()) === "System");
  });

  await galleryChecks(browser, url, { check, withPage, prototypes });

  // Gallery filtering
  await withPage(browser, { viewport: DESKTOP }, async (page, errors) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const search = page.getByRole("searchbox", { name: "Search prototypes" });
    await search.pressSequentially("zzzq", { delay: 10 });
    check("gallery: fast typing keeps every character", (await search.inputValue()) === "zzzq");
    await page.waitForTimeout(400);
    check("gallery: no-match message", await page.getByText("No matches.").isVisible());
    await search.fill("");
    await page.waitForTimeout(400);
    errors.length = 0;
    const superseded = await typeThroughTransitions(page, search, "motion");
    check("gallery: keystrokes interrupt running view transitions (the case under test)", superseded > 0, String(superseded));
    check("gallery: an interrupted view transition throws no error", errors.length === 0, errors.join(" | "));
    // The one card is named, so a new prototype that also matches is easy to see.
    const found = await page.locator("main a[href^='/prototypes/']").evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    check("gallery: the interrupted filter still keeps every character and filters", (await search.inputValue()) === "motion" && found.join() === "/prototypes/motion-tuner", found.join());
    await search.fill("");
    const result = await clickTagAndWatchTransition(page);
    check("gallery: filtering animates (view transition)", result === "animated", result);
  });

  await withPage(browser, { viewport: DESKTOP, reducedMotion: "reduce" }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const result = await clickTagAndWatchTransition(page);
    check("gallery: reduced motion filters instantly", result === "skipped", result);
  });

  await withPage(browser, {}, async (page) => {
    const hidden = prototypes.filter((p) => !p.metadata.public).map((p) => `/p/${p.slug}`);
    for (const path of ["/prototypes/does-not-exist", "/p/does-not-exist", "/how-it-works/does-not-exist", ...hidden]) {
      const res = await page.goto(`${url}${path}`);
      check(`routing: ${path} returns 404`, res?.status() === 404, String(res?.status()));
    }
  });
}

const objectTransform = (page) =>
  page.evaluate(() => getComputedStyle(document.querySelector(".bg-primary.size-12")).transform);
const stored = (page) => page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY);

async function motionTunerChecks(browser, url) {
  const path = `${url}/prototypes/motion-tuner`;

  for (const [label, viewport] of [["mobile", MOBILE], ["desktop", DESKTOP]]) {
    await withPage(browser, { viewport, hasTouch: label === "mobile" }, async (page) => {
      await page.goto(path, { waitUntil: "networkidle" });
      const replay = page.getByRole("button", { name: "Replay" });
      check(`motion-tuner ${label}: Replay has the accessible name "Replay"`, (await replay.count()) === 1);
      await checkIconOnly(page, replay, `motion-tuner ${label}: Replay`, label === "mobile");

      await replay.click();
      const t1 = await objectTransform(page);
      await page.waitForTimeout(150);
      check(`motion-tuner ${label}: animation actually runs`, t1 !== (await objectTransform(page)));

      if (label === "mobile") {
        const toggle = page.getByRole("button", { name: "Controls" });
        check('motion-tuner mobile: Controls has the accessible name "Controls"', (await toggle.count()) === 1);
        await checkIconOnly(page, toggle, "motion-tuner mobile: Controls", true);
        await toggle.click();
        await page.waitForTimeout(400);
        check("motion-tuner mobile: drawer opens (in flow)", (await toggle.getAttribute("aria-expanded")) === "true");
        const layout = await page.evaluate(() => {
          const o = document.querySelector(".bg-primary.size-12").getBoundingClientRect();
          const bar = document.querySelector("[aria-expanded]").getBoundingClientRect();
          return { below: o.bottom <= bar.top, fits: document.documentElement.scrollHeight <= innerHeight };
        });
        check("motion-tuner mobile: object stays visible with drawer open", layout.below && layout.fits);
      }

      await page.getByRole("button", { name: "Out expo" }).click();
      check(`motion-tuner ${label}: preset is saved`, (await stored(page))?.includes("0.16"));
      check(
        `motion-tuner ${label}: CSS readout matches`,
        (await page.locator("output:visible").textContent()) === "cubic-bezier(0.16, 1, 0.3, 1)",
      );
      await page.getByRole("button", { name: "Randomize" }).click();
      const randomized = await stored(page);
      await page.reload({ waitUntil: "networkidle" });
      check(`motion-tuner ${label}: settings persist across reload`, (await stored(page)) === randomized);
      await page.getByRole("button", { name: "Reset" }).click();
      check(`motion-tuner ${label}: Reset clears saved settings`, (await stored(page)) === null);

      // The reload above closes the mobile drawer.
      if (label === "mobile" && (await page.getByRole("button", { name: "Controls" }).getAttribute("aria-expanded")) !== "true") {
        await page.getByRole("button", { name: "Controls" }).click();
        await page.waitForTimeout(400);
      }
      const duration = page.getByRole("slider", { name: "Duration" });
      await duration.scrollIntoViewIfNeeded();
      const before = await duration.inputValue();
      const box = await duration.evaluate((el) => {
        const r = el.closest("[data-slot=slider]").getBoundingClientRect();
        return { x: r.x + r.width * 0.75, y: r.y + r.height / 2 - 12, height: r.height };
      });
      if (label === "mobile") await page.touchscreen.tap(box.x, box.y);
      else await page.mouse.click(box.x, box.y);
      await page.waitForTimeout(100);
      check(
        `motion-tuner ${label}: a ${label === "mobile" ? "tap" : "click"} 12px off the slider's track, inside its 44px row, moves it`,
        box.height >= 44 && (await duration.inputValue()) !== before,
        `height ${box.height}, ${before} → ${await duration.inputValue()}`,
      );
    });
  }

  // Randomize never overshoots (many samples); manual sliders still can.
  await withPage(browser, { viewport: DESKTOP }, async (page) => {
    await page.goto(path, { waitUntil: "networkidle" });
    const randomize = page.getByRole("button", { name: "Randomize" });
    let worst = null;
    for (let i = 0; i < 60; i++) {
      await randomize.click();
      const { curve } = JSON.parse(await stored(page));
      if (curve[1] < 0 || curve[1] > 1 || curve[3] < 0 || curve[3] > 1) worst = curve;
    }
    check("motion-tuner: 60 random curves never overshoot (y in 0–1)", worst === null, JSON.stringify(worst));
    const y1 = page.locator("aside").getByRole("slider", { name: "Y1", exact: true });
    const bounds = await y1.evaluate((el) => [el.getAttribute("min"), el.getAttribute("max")]);
    check("motion-tuner: manual y range still allows −0.5 to 1.5", bounds[0] === "-0.5" && bounds[1] === "1.5", JSON.stringify(bounds));
  });

  await withPage(browser, { viewport: DESKTOP, reducedMotion: "reduce" }, async (page) => {
    await page.goto(path, { waitUntil: "networkidle" });
    const running = () =>
      page.evaluate(() =>
        document.querySelector(".bg-primary.size-12").getAnimations().some((a) => a.playState === "running"),
      );
    await page.getByRole("button", { name: "Linear" }).click();
    check("motion-tuner: reduced motion skips auto-replay", !(await running()));
    await page.getByRole("button", { name: "Replay" }).click();
    check("motion-tuner: reduced motion still animates on Replay", await running());
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2), { flags: ["no-build"], options: ["port"] });
  if (args.positional.length > 0) throw new Error(`Unexpected argument ${args.positional[0]}`);
  const port = Number(args.options.port?.at(-1) ?? "3110");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("--port must be a whole number from 1 to 65535");
  }

  const { prototypes, errors } = discover();
  failOnDiscoveryErrors(errors);
  const slugs = prototypes.map((p) => p.slug);

  if (!args.flags.has("no-build")) {
    const build = spawnSync(process.execPath, [nextBin, "build"], { cwd: ROOT, stdio: "inherit" });
    if (build.status !== 0) throw new Error("next build failed");
  }

  const { server, url, cookie } = await startGatedServer({ root: ROOT, port });
  session = cookie;
  const browser = await chromium.launch();
  const version = browser.version();
  try {
    await platformChecks(browser, url, prototypes);
    await signInChecks(browser, url);
    await identityChecks(browser, url, { check, withPage, slugs });
    await galleryLinkChecks(browser, url, { check, withPage, slugs });
    if (slugs.includes("motion-tuner")) await motionTunerChecks(browser, url);
    if (slugs.includes("motion-tuner")) await motionTunerWorkbenchChecks(browser, url, { check, withPage });
    if (slugs.includes("nightwire") && slugs.includes("nightwire-tuner")) await nightwireChecks(browser, url, { check, withPage });
    if (slugs.includes("nightwire-tuner")) await nightwireTunerChecks(browser, url, { check, withPage });
    if (slugs.includes("meeting-room")) await meetingRoomChecks(browser, url, { check, withPage });
    if (slugs.includes("nightwire")) await nightwireDailyChecks(browser, url, { check, withPage });
    if (slugs.includes("stockroom")) await stockroomChecks(browser, url, { check, withPage, session });
  } finally {
    await browser.close();
    server.kill();
  }
  // Stockroom again on a plain-HTTP LAN address, with its own server and browser.
  if (slugs.includes("stockroom")) await lanChecks({ root: ROOT, port: port < 65535 ? port + 1 : port - 1, check });

  const failed = results.filter((r) => !r.ok).length;
  console.log(
    `\ncheck:ui ${failed === 0 ? "passed" : "FAILED"}: ${results.length - failed}/${results.length} checks, ` +
      `Chromium ${version}, ${new Date().toISOString()}`,
  );
  if (failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
