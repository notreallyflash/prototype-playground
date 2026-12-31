// Review Mode (C-38): a guided review of each prototype that runs in Trail,
// kept in the browser. Called by check-ui.mjs; `--only review` runs it alone.

import { chooseTheme } from "./theme-checks.mjs";

/** The prototypes with a test plan, with their titles and how many tasks each plan has. */
const PLANS = [
  ["meeting-room", "Atrium", 7],
  ["stockroom", "Stockroom", 6],
  ["nightwire", "Nightwire", 6],
  ["nightwire-tuner", "Nightwire Tuner", 7],
  ["motion-tuner", "Motion Tuner", 6],
];
const PROJECTS = ["loop", "launchpad", "ecodrop", "pebble", "veridian"];
const SIZES = [
  ["1280px", { width: 1280, height: 800 }],
  ["375px", { width: 375, height: 740 }],
  ["320px", { width: 320, height: 568 }],
];

const stored = (page, slug) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), `trail:review:${slug}`);
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const small = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("main button, main a, main label:has(input[type=radio]), main input:not([type=radio]), main textarea")]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ el, box }) => `${(el.getAttribute("aria-label") ?? el.textContent).trim().slice(0, 30)} ${Math.round(box.width)}x${Math.round(box.height)}`),
  );
const start = async (page, title) => {
  await page.getByLabel("Review title").fill(title);
  await page.getByRole("button", { name: "Start review" }).click();
  await page.getByRole("heading", { name: title, level: 2 }).waitFor();
};
const task = (page, id) => page.locator(`[data-task="${id}"]`);
/** Radios are hidden inputs under their labels, so press the label as a person does. */
const mark = (page, id, status) => task(page, id).locator("label", { hasText: status }).click();

/** @param {{ check: Function, withPage: Function, slugs: string[] }} tools */
export async function reviewChecks(browser, url, { check, withPage, slugs }) {
  const plans = PLANS.filter(([slug]) => slugs.includes(slug));
  if (plans.length === 0) return;

  // Signed out, nothing says which prototypes can be reviewed; and a project that doesn't run here has no review.
  await withPage(browser, { signedOut: true }, async (page) => {
    const places = [];
    for (const slug of [plans[0][0], "no-such-prototype", "pebble"]) {
      const response = await page.goto(`${url}/review/${slug}`);
      places.push(`${response.status()} ${new URL(page.url()).pathname}`);
    }
    check("review: signed out, every review address leads to the sign-in page alike", places.every((p) => p === "200 /login"), places.join(", "));
    const body = await page.content();
    check("review: signed out, the page holds nothing of a test plan", !/scenario|Review mode|Start a review/i.test(body));
  });
  await withPage(browser, {}, async (page) => {
    const statuses = [];
    for (const slug of [...PROJECTS, "no-such-prototype", "..%2f..%2fpackage"]) statuses.push((await page.goto(`${url}/review/${slug}`)).status());
    check("review: no review for a project under More projects, or for an unknown address", statuses.every((s) => s === 404), statuses.join(", "));
    await page.goto(`${url}/projects/loop`, { waitUntil: "networkidle" });
    check("review: a project's page offers no review", (await page.locator('a[href^="/review/"]').count()) === 0);
  });

  // Every entry point: from the prototype's header to its review, and back both ways.
  for (const [slug, title, tasks] of plans) {
    await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, async (page, errors) => {
      await page.goto(`${url}/prototypes/${slug}`, { waitUntil: "networkidle" });
      const before = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([key]) => !key.startsWith("trail:review:")).sort()));
      await page.getByRole("navigation", { name: "Trail" }).getByRole("link", { name: `Review ${title}`, exact: true }).click();
      await page.waitForURL(`**/review/${slug}`);
      await page.getByRole("heading", { level: 1, name: `Review ${title}`, exact: true }).waitFor();
      check(`review ${slug}: the prototype's header opens its review, with one h1`, (await page.locator("h1").count()) === 1);
      const build = (await page.locator("[data-build]").textContent()).trim();
      check(`review ${slug}: the page names the build being served`, build.length >= 8 && build !== "unknown" && build !== "development", build);
      check(`review ${slug}: it says reviews stay in this browser`, /Kept in this browser only/.test(await page.locator("[data-local-note]").textContent()));
      check(`review ${slug}: with none yet, it says so`, await page.getByText(`No finished reviews of ${title} in this browser yet.`).isVisible());

      await start(page, `Check of ${title}`);
      check(`review ${slug}: the plan has ${tasks} tasks, none marked`, (await page.locator("li[data-task]").count()) === tasks && (await page.getByText(`0 of ${tasks} tasks marked`, { exact: true }).isVisible()));
      const first = await page.locator("li[data-task]").first().getAttribute("data-task");
      await mark(page, first, "Completed");
      check(`review ${slug}: marking a task moves the progress`, await page.getByText(`1 of ${tasks} tasks marked`, { exact: true }).isVisible());
      const session = (await stored(page, slug)).sessions[0];
      check(`review ${slug}: the session is saved under its own key, with the build`, session.tasks[first] === "done" && session.build === build && session.finishedAt === null, JSON.stringify(session));
      const after = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([key]) => !key.startsWith("trail:review:")).sort()));
      check(`review ${slug}: nothing else in the browser's storage changed`, before === after);

      const back = page.getByRole("navigation", { name: "Trail" });
      check(`review ${slug}: the header leads back to the prototype and to the gallery`, (await back.getByRole("link", { name: `Back to ${title}` }).getAttribute("href")) === `/prototypes/${slug}` && (await back.getByRole("link", { name: "Gallery" }).getAttribute("href")) === "/");
      const open = page.getByRole("link", { name: `Open ${title} in a new tab` });
      check(`review ${slug}: the prototype opens in another tab, so the review stays`, (await open.getAttribute("target")) === "_blank" && (await open.getAttribute("href")) === `/prototypes/${slug}`);
      check(`review ${slug}: no page or console error`, errors.length === 0, errors.join(" | "));
    });
  }

  // One whole review, on the first plan: statuses, findings, validation, refresh, finishing, the summary, deleting.
  const [slug, title, tasks] = plans[0];
  await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] }, async (page, errors) => {
    await page.goto(`${url}/review/${slug}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Start review" }).click();
    check("review: a review without a title is refused, with the message at the field", (await page.locator("main [role=alert]").textContent()).includes("Give the review a title") && (await page.evaluate(() => document.activeElement?.getAttribute("aria-invalid"))) === "true" && (await stored(page, slug)) === null);
    await start(page, "Walkthrough <b>one</b>");
    check("review: starting puts focus on the review's heading", (await page.evaluate(() => document.activeElement?.id)) === "review-session");
    check("review: a title is shown as text, never as markup", (await page.locator("#review-session b").count()) === 0);

    const ids = await page.locator("li[data-task]").evaluateAll((items) => items.map((item) => item.dataset.task));
    await mark(page, ids[0], "Completed");
    await mark(page, ids[1], "Blocked");
    await mark(page, ids[2], "Not applicable");
    await mark(page, ids[3], "Completed");
    await mark(page, ids[3], "Not started");
    const bar = page.getByRole("progressbar");
    check("review: three statuses are marked and one taken back", (await bar.getAttribute("aria-valuenow")) === "3" && (await bar.getAttribute("aria-valuemax")) === String(tasks));
    check("review: each status has a word and a shape", (await task(page, ids[1]).locator("label:has(:checked)").textContent()).trim() === "Blocked" && (await task(page, ids[1]).locator("label:has(:checked) svg").count()) === 1);

    // Keyboard: the status group is one Tab stop, and the arrows move within it.
    await task(page, ids[4]).locator("input[type=radio]").first().focus();
    await page.keyboard.press("ArrowRight");
    const outlined = await task(page, ids[4]).locator("label:has(:focus-visible)").evaluate((label) => getComputedStyle(label).outlineStyle !== "none" && parseFloat(getComputedStyle(label).outlineWidth) >= 2);
    check("review: the arrow keys choose a status, and the choice shows a focus outline", (await task(page, ids[4]).getAttribute("data-status")) === "done" && outlined);
    await page.keyboard.press("Tab");
    check("review: Tab leaves the status group in one step", await page.evaluate(() => document.activeElement?.tagName === "BUTTON" && document.activeElement.textContent.includes("Add a finding")));

    // An issue on a task, by keyboard from there.
    await page.keyboard.press("Enter");
    const editor = task(page, ids[4]).locator("form");
    await editor.waitFor();
    check("review: adding a finding puts focus in its text field", await page.evaluate(() => document.activeElement?.tagName === "TEXTAREA"));
    await editor.getByRole("button", { name: "Save finding" }).click();
    check("review: an empty finding is refused, and nothing is saved", (await editor.getByRole("alert").textContent()).includes("Write what you saw") && (await stored(page, slug)).sessions[0].findings.length === 0);
    check("review: an observation has no severity to choose", (await editor.getByRole("group", { name: "Severity" }).count()) === 0);
    await editor.locator("label", { hasText: "Issue" }).click();
    await editor.getByRole("group", { name: "Severity" }).locator("label", { hasText: "High" }).click();
    await editor.getByLabel("What you saw").fill("The confirmation closed before I could read it.");
    await page.keyboard.press("Control+Enter");
    await editor.getByRole("button", { name: "Save finding" }).click();
    const noted = task(page, ids[4]).locator("[data-finding]");
    check("review: a saved issue shows its severity in words", (await noted.count()) === 1 && /Issue.*High/.test(await noted.first().textContent()), await noted.first().textContent().catch(() => ""));

    // An observation on the prototype as a whole, then edited into a critical issue.
    const general = task(page, "general");
    await general.getByRole("button", { name: /Add a finding/ }).click();
    await general.getByLabel("What you saw").fill("The first screen is calm.");
    await general.getByRole("button", { name: "Save finding" }).click();
    check("review: an observation is saved without a severity", (await stored(page, slug)).sessions[0].findings.find((f) => f.taskId === null)?.severity === null && /Observation/.test(await general.locator("[data-finding]").textContent()));
    await general.getByRole("button", { name: /^Edit finding/ }).click();
    await general.locator("form label", { hasText: "Issue" }).click();
    await general.getByRole("group", { name: "Severity" }).locator("label", { hasText: "Critical" }).click();
    await general.getByLabel("What you saw").fill("The first screen never finished loading.");
    await general.getByRole("button", { name: "Save changes" }).click();
    const edited = (await stored(page, slug)).sessions[0].findings.find((f) => f.taskId === null);
    check("review: editing changes the finding's text, kind and severity, and keeps one finding", edited.kind === "issue" && edited.severity === "critical" && edited.text === "The first screen never finished loading." && (await general.locator("[data-finding]").count()) === 1, JSON.stringify(edited));

    // A second finding, deleted: asks first, focus on Keep, and Enter twice deletes nothing.
    await task(page, ids[0]).getByRole("button", { name: /Add a finding/ }).click();
    await task(page, ids[0]).getByLabel("What you saw").fill("To delete.");
    await task(page, ids[0]).getByRole("button", { name: "Save finding" }).click();
    await task(page, ids[0]).getByRole("button", { name: /^Delete finding: To delete/ }).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.textContent === "Keep");
    await page.keyboard.press("Enter");
    check("review: deleting a finding asks first, and a second Enter keeps it", (await task(page, ids[0]).locator("[data-finding]").count()) === 1 && (await stored(page, slug)).sessions[0].findings.length === 3);
    await task(page, ids[0]).getByRole("button", { name: /^Delete finding: To delete/ }).click();
    await task(page, ids[0]).getByRole("button", { name: "Delete finding", exact: true }).click();
    check("review: confirming deletes that finding only", (await task(page, ids[0]).locator("[data-finding]").count()) === 0 && (await stored(page, slug)).sessions[0].findings.length === 2);

    // Refresh: everything is still there.
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Walkthrough <b>one</b>", level: 2 }).waitFor();
    const afterReload = await page.locator("li[data-task]").evaluateAll((items) => items.map((item) => item.dataset.status));
    check("review: after a refresh the statuses and findings are as they were", afterReload.join() === ["done", "blocked", "na", "todo", "done", ...Array(tasks - 5).fill("todo")].join() && (await page.locator("[data-finding]").count()) === 2, afterReload.join());

    // Finish: the summary counts what was recorded, and claims nothing more.
    await page.getByRole("button", { name: "Finish review" }).click();
    await page.getByRole("heading", { name: "Walkthrough <b>one</b>", level: 2 }).waitFor();
    const count = async (status) => Number(await page.locator(`[data-count="${status}"] dd`).textContent());
    check("review: finishing shows the summary, with focus on its heading", (await page.evaluate(() => document.activeElement?.id)) === "review-summary" && (await page.getByText("Review summary", { exact: true }).isVisible()));
    check("review: the summary counts tasks by status", (await count("done")) === 2 && (await count("blocked")) === 1 && (await count("na")) === 1 && (await count("todo")) === tasks - 4);
    const groups = await page.locator("#summary-findings ~ div h3").allTextContents();
    check("review: findings are grouped by severity, the most serious first", /^Critical issues/.test(groups[0]) && /^High issues/.test(groups[1]) && groups.length === 2, groups.join(" | "));
    const words = await page.locator("main").innerText();
    check("review: the summary says findings are a person's observations, not verified defects", /not verified defects/.test(words));
    check("review: it says a finished review doesn't approve the prototype, and gives no score", /does not approve the prototype for production/.test(words) && !/\d\s*%|\bscore:|\brating\b|out of 10|\bpassed\b/i.test(words));
    check("review: the blocked task is named", await page.getByRole("heading", { name: "Blocked tasks" }).isVisible());
    await page.getByRole("button", { name: "Copy summary as text" }).click();
    await page.getByText("Copied.", { exact: true }).waitFor();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    check("review: the summary can be copied as text, with the same caution", copied.includes("[Critical] The first screen never finished loading.") && copied.includes("does not approve the prototype for production") && copied.includes("2 completed, 1 blocked, 1 not applicable"), copied.slice(0, 300));

    // Reopen, finish again, then the list of reviews and deleting one.
    await page.getByRole("button", { name: "Reopen review" }).click();
    await page.getByText("Review in progress", { exact: true }).waitFor();
    check("review: a reopened review has its statuses and findings", (await page.getByRole("progressbar").getAttribute("aria-valuenow")) === "4" && (await page.locator("[data-finding]").count()) === 2);
    await page.getByRole("button", { name: "Finish review" }).click();
    await page.getByRole("button", { name: `All reviews of ${title}` }).click();
    await page.getByRole("heading", { name: "Start a review" }).waitFor();
    check("review: a finished review is listed, with its counts", (await page.locator("[data-session]").count()) === 1 && /4 of \d+ tasks marked/.test(await page.locator("[data-session]").textContent()) && /2 findings/.test(await page.locator("[data-session]").textContent()));
    await page.reload({ waitUntil: "networkidle" });
    check("review: it is still listed after a refresh", (await page.locator("[data-session]").count()) === 1);
    await page.getByRole("button", { name: /^Delete review/ }).click();
    await page.waitForFunction(() => document.activeElement?.textContent === "Keep");
    await page.keyboard.press("Enter");
    check("review: deleting a review asks first, and Enter keeps it", (await page.locator("[data-session]").count()) === 1);
    await page.getByRole("button", { name: /^Delete review: / }).click();
    await page.getByRole("button", { name: "Delete review", exact: true }).click();
    check("review: confirming deletes it from the browser, and the empty state returns", (await stored(page, slug)).sessions.length === 0 && (await page.getByText(`No finished reviews of ${title} in this browser yet.`).isVisible()));

    // Damaged storage is put right, not shown as an error.
    await page.evaluate((key) => localStorage.setItem(key, '{"sessions":[{"id":"x","title":"Kept","startedAt":"2026-12-31T08:00:00.000Z","finishedAt":"2026-12-31T09:00:00.000Z","tasks":{"gone":"done","' + "find-day" + '":"nonsense"},"findings":[{"id":"f","kind":"issue","severity":"huge","text":"Odd","createdAt":"2026-12-31T08:30:00.000Z"},{"bad":1}]},{"title":7},"junk"]}'), `trail:review:${slug}`);
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^View summary/ }).click();
    check("review: damaged stored reviews are cleaned, and what can be read is kept", (await page.locator("[data-session]").count()) === 0 && (await count("done")) === 0 && (await page.locator("[data-summary-finding]").count()) === 1 && /Medium/.test(await page.locator("[data-summary-finding]").textContent()));
    await page.evaluate((key) => localStorage.setItem(key, "not json"), `trail:review:${slug}`);
    await page.reload({ waitUntil: "networkidle" });
    check("review: unreadable storage gives the empty state", await page.getByRole("heading", { name: "Start a review" }).isVisible());
    check("review: no page or console error in a whole review", errors.length === 0, errors.join(" | "));
  });

  // Storage that refuses to save: the review goes on in the tab, and says so.
  await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, async (page) => {
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (String(key).startsWith("trail:review:")) throw new DOMException("full", "QuotaExceededError");
        return set.call(this, key, value);
      };
    });
    await page.goto(`${url}/review/${slug}`, { waitUntil: "networkidle" });
    await start(page, "Unsaved");
    check("review: when the browser refuses to save, the review goes on and says it is in this tab only", /kept in this tab only/.test(await page.locator("main [role=alert]").first().textContent()) && (await stored(page, slug)) === null);
  });

  // Each width, in both themes: a review under way and its summary.
  for (const [label, viewport] of SIZES) {
    await withPage(browser, { viewport, hasTouch: viewport.width < 600, reducedMotion: "reduce" }, async (page, errors) => {
      await page.goto(`${url}/review/${slug}`, { waitUntil: "networkidle" });
      const found = [`start ${await overflow(page)} [${(await small(page)).join("; ")}]`];
      await start(page, "A fairly long review title, to see how it wraps on a narrow screen");
      const general = task(page, "general");
      await general.getByRole("button", { name: /Add a finding/ }).click();
      await general.locator("form label", { hasText: "Issue" }).click();
      await general.getByLabel("What you saw").fill("Averyveryverylongwordwithoutanyspacesthatmustwrapinsideitscardandnotpushthepagewide. Then ordinary words.");
      found.push(`editor ${await overflow(page)} [${(await small(page)).join("; ")}]`);
      await general.getByRole("button", { name: "Save finding" }).click();
      for (const [name, theme] of [["Light", "light"], ["Dark", "dark"]]) {
        await chooseTheme(page, name);
        const colours = await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector("[data-task]")).backgroundColor]);
        found.push(`${theme} run ${await overflow(page)} [${(await small(page)).join("; ")}] ${colours.join("/")}`);
      }
      await page.getByRole("button", { name: "Finish review" }).click();
      await page.getByText("Review summary", { exact: true }).waitFor();
      found.push(`summary ${await overflow(page)} [${(await small(page)).join("; ")}]`);
      check(`review ${label}: no sideways scroll and no small target, at the start, in a review, in the editor and in the summary`, found.every((f) => / 0 \[\]/.test(f)), found.join(" | "));
      const [light, dark] = found.filter((f) => / run /.test(f)).map((f) => f.split("] ")[1]);
      check(`review ${label}: light and dark each have their own colours`, light && dark && light !== dark, `${light} vs ${dark}`);
      check(`review ${label}: no page or console error`, errors.length === 0, errors.join(" | "));
    });
  }
}
