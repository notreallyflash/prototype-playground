// Motion Tuner's workbench checks: the graph, the numbers, the preview and
// the CSS always agree, and play, pause, replay, compare and copy work.
//
//   node scripts/lib/motion-tuner-checks.mjs               against the existing production build
//   node scripts/lib/motion-tuner-checks.mjs --url <url>   against a running dev server
//
// For check:ui: await motionTunerWorkbenchChecks(browser, url, { check, withPage });
import path from "node:path";
import { pathToFileURL } from "node:url";

const LAYOUTS = [
  ["mobile", { width: 375, height: 740 }],
  ["desktop", { width: 1280, height: 800 }],
];

const button = (page, name) => page.getByRole("button", { name, exact: true });
const field = (page, name) => page.getByRole("spinbutton", { name: `${name} value` });
const handle = (page, n) => page.getByRole("slider", { name: `Handle ${n}` });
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
    const cssDuration = Number(/(\d+)ms/.exec(document.querySelector("[data-css]").textContent)[1]);
    return {
      agree: near(handles, fields, 0.01) && near(path, fields, 0.0001) && near(css, fields, 0.0001) && near(preview, fields, 0.0001) && duration === cssDuration,
      fields, handles, path, css, preview, duration, cssDuration,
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

export async function motionTunerWorkbenchChecks(browser, url, { check, withPage }) {
  const open = (options, fn) =>
    withPage(browser, { viewport: LAYOUTS[1][1], ...options }, async (page, errors) => {
      await page.goto(`${url}/prototypes/motion-tuner`, { waitUntil: "networkidle" });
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
      check(`${name}: the CSS has the exact duration`, (await css(page)).includes("1234ms"), await css(page));
      await button(page, "Out back").click();
      await agrees("choosing a preset");
      check(`${name}: the chosen preset is marked`, (await button(page, "Out back").getAttribute("aria-pressed")) === "true");

      // Copy.
      await button(page, "Copy").click();
      const copied = page.getByRole("status").getByText("Copied", { exact: true });
      await copied.waitFor();
      const [clipboard, shown] = [await page.evaluate(() => navigator.clipboard.readText()), await css(page)];
      const flat = (text) => text.replace(/\s+/g, " ").trim();
      check(`${name}: Copy says so, and copies what is shown`, flat(clipboard) === flat(shown) && clipboard === "transition: transform 1234ms cubic-bezier(0.175, 0.885, 0.32, 1.275);", clipboard);
      await button(page, "Out expo").click();
      check(`${name}: "Copied" goes when the CSS changes`, (await copied.count()) === 0);

      // Compare.
      const compared = page.locator("[data-preview=compared]");
      check(`${name}: nothing is compared at first`, (await compared.count()) === 0);
      await button(page, "Pin current").click();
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
          const bar = document.querySelector("[aria-expanded]").getBoundingClientRect().top;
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
