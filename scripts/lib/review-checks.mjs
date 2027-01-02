// Review Mode (C-38): a guided review of each prototype that runs in Trail,
// kept in the browser. Called by check-ui.mjs; `--only review` runs it alone.

import { chooseTheme } from "./theme-checks.mjs";

/** The prototypes with a test plan, with their titles and how many tasks each plan has. */
export const PLANS = [
  ["meeting-room", "Atrium", 7],
  ["stockroom", "Stockroom", 6],
  ["nightwire", "Nightwire", 6],
  ["nightwire-tuner", "Nightwire Tuner", 7],
  ["motion-tuner", "Motion Tuner", 6],
  ["prism", "Prism", 6],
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
const mark = (page, id, status) => task(page, id).locator("label").filter({ hasText: new RegExp(`^${status}$`) }).click();
/** What has focus, by the mark its button carries, and where the page is scrolled to. */
const focused = (page) => page.evaluate(() => { const el = document.activeElement; return el === document.body ? "body" : (["add", "edit", "delete", "discard", "deleteAll", "deleteReview"].find((name) => name in el.dataset) ?? el.id ?? el.tagName); });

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
    check("review: saving a new finding puts focus back on Add a finding, where it began", (await focused(page)) === "add" && (await page.evaluate(() => document.activeElement.closest("[data-task]")?.dataset.task)) === ids[4], await focused(page));
    await task(page, ids[4]).getByRole("button", { name: /Add a finding/ }).click();
    await page.keyboard.press("Tab");
    await task(page, ids[4]).getByRole("button", { name: "Cancel", exact: true }).click();
    check("review: cancelling a new finding puts focus back on Add a finding", (await focused(page)) === "add" && (await task(page, ids[4]).locator("[data-finding]").count()) === 1, await focused(page));
    await task(page, ids[4]).getByRole("button", { name: /^Edit finding/ }).click();
    await task(page, ids[4]).getByRole("button", { name: "Cancel", exact: true }).click();
    check("review: cancelling an edit puts focus back on that finding's Edit button", (await focused(page)) === "edit", await focused(page));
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
    check("review: saving an edit puts focus back on that finding's Edit button", (await focused(page)) === "edit" && (await page.evaluate(() => document.activeElement.closest("[data-task]")?.dataset.task)) === "general", await focused(page));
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
    check("review: keeping a finding puts focus back on its Delete button", (await focused(page)) === "delete", await focused(page));
    check("review: deleting a finding asks first, and a second Enter keeps it", (await task(page, ids[0]).locator("[data-finding]").count()) === 1 && (await stored(page, slug)).sessions[0].findings.length === 3);
    await task(page, ids[0]).getByRole("button", { name: /^Delete finding: To delete/ }).click();
    await task(page, ids[0]).getByRole("button", { name: "Delete finding", exact: true }).click();
    check("review: after a finding is deleted, focus is on Add a finding in the same task", (await focused(page)) === "add" && (await page.evaluate(() => document.activeElement.closest("[data-task]")?.dataset.task)) === ids[0], await focused(page));
    check("review: confirming deletes that finding only", (await task(page, ids[0]).locator("[data-finding]").count()) === 0 && (await stored(page, slug)).sessions[0].findings.length === 2);

    // Refresh: everything is still there. The browser puts the page back where it was scrolled to, and nothing else moves it.
    const scrolledTo = await page.evaluate(() => scrollY);
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Walkthrough <b>one</b>", level: 2 }).waitFor();
    const afterReload = await page.locator("li[data-task]").evaluateAll((items) => items.map((item) => item.dataset.status));
    check("review: a stored review appearing after a refresh moves neither focus nor the page", scrolledTo > 400 && (await focused(page)) === "body" && Math.abs((await page.evaluate(() => scrollY)) - scrolledTo) <= 2, `${await focused(page)} at ${await page.evaluate(() => scrollY)}, was at ${scrolledTo}`);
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
    await page.getByRole("button", { name: "Copy as Markdown" }).click();
    await page.getByText("Copied.", { exact: true }).waitFor();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const md = copied.split(/\r?\n/); // Windows puts \r\n on the clipboard
    check("review: the copied summary is Markdown: a title, the review's facts, and a list of results", md[0] === "# Walkthrough \\<b\\>one\\</b\\>" && md.includes(`- **Prototype:** ${title}`) && md.includes("## Task results") && md.some((line) => /^- \*\*Started:\*\* \d{1,2} \w{3} \d{4}, \d{2}:\d{2}$/.test(line)) && md.includes("- **Completed:** 2") && md.includes("- **Blocked:** 1") && md.includes(`- **In the plan:** ${tasks}`), md.slice(0, 16).join(" / "));
    const firstTask = md.findIndex((line) => line.startsWith("1. **Completed:** "));
    check("review: it gives every task's result under its scenario, with the findings noted on it", md.filter((line) => /^\d+\. \*\*(Completed|Blocked|Not applicable|Not started):\*\* /.test(line)).length === tasks && md.filter((line) => line.startsWith("### ")).length >= 3 && firstTask > 0 && md.some((line) => line === "   - Issue, High: The confirmation closed before I could read it."), md.slice(firstTask - 2, firstTask + 8).join(" / "));
    check("review: it lists findings by severity and ends with what the record is not", md.indexOf("### Critical issues") > md.indexOf("## Findings") && md.indexOf("### High issues") > md.indexOf("### Critical issues") && md.some((line) => line.startsWith("- The first screen never finished loading. (")) && md.includes("## What this record is") && /not confirmed defects/.test(copied) && /does not approve the prototype for production/.test(copied), md.slice(-12).join(" / "));
    check("review: what a person typed can't break the Markdown", !/<b>/.test(copied) && !md.some((line) => /^\s*[-#>|].*\n/.test(line)));

    // Reopen, finish again, then the list of reviews and deleting one.
    await page.getByRole("button", { name: "Reopen review" }).click();
    await page.getByText("Review in progress", { exact: true }).waitFor();
    check("review: a reopened review has its statuses and findings", (await page.getByRole("progressbar").getAttribute("aria-valuenow")) === "4" && (await page.locator("[data-finding]").count()) === 2);
    check("review: reopening puts focus on the review's heading", (await focused(page)) === "review-session");
    await page.getByRole("button", { name: "Finish review" }).click();
    await page.getByText("Review summary", { exact: true }).waitFor();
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

  // Discarding a review in progress asks first. Then: the keyboard alone, another tab, and notes of several lines in the Markdown.
  await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] }, async (page, errors) => {
    await page.goto(`${url}/review/${slug}`, { waitUntil: "networkidle" });
    check("review: arriving moves neither focus nor the page", (await focused(page)) === "body" && (await page.evaluate(() => scrollY)) === 0);
    check("review: the page says reviews stay after signing out", /stay here after you sign out/.test(await page.locator("[data-local-note]").textContent()));

    await start(page, "To discard");
    const [firstId, secondId] = await page.locator("li[data-task]").evaluateAll((items) => items.map((item) => item.dataset.task));
    await mark(page, firstId, "Blocked");
    await page.getByRole("button", { name: "Discard this review" }).click();
    await page.waitForFunction(() => document.activeElement?.textContent === "Keep reviewing");
    check("review: discarding asks first, saying what would be lost", /Discard "To discard"\? Its 1 marked task and 0 findings can't be brought back\./.test(await page.locator("[data-confirm]").textContent()));
    await page.keyboard.press("Enter");
    check("review: a second Enter keeps the review, with focus back on Discard", (await stored(page, slug)).sessions.length === 1 && (await focused(page)) === "discard" && (await page.locator("[data-confirm]").count()) === 0);
    await page.goto(`${url}/prototypes/${slug}`, { waitUntil: "networkidle" });
    await page.goBack({ waitUntil: "networkidle" });
    check("review: leaving the page and coming back discards nothing", (await stored(page, slug)).sessions[0]?.title === "To discard" && (await task(page, firstId).getAttribute("data-status")) === "blocked");
    await page.getByRole("button", { name: "Discard this review" }).click();
    await page.getByRole("button", { name: "Discard review", exact: true }).click();
    await page.getByRole("heading", { name: "Start a review" }).waitFor();
    check("review: confirming discards it: nothing is kept, and focus is on Start a review", (await stored(page, slug)).sessions.length === 0 && (await page.locator("[data-session]").count()) === 0 && (await focused(page)) === "review-start");

    // The keyboard alone: add, save, change, delete. Enter pressed again never saves or deletes a second time.
    await start(page, "Notes *with* #marks");
    const here = task(page, firstId);
    const findings = async () => (await stored(page, slug)).sessions[0].findings;
    await here.getByRole("button", { name: /^Add a finding/ }).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.tagName === "TEXTAREA");
    await page.keyboard.insertText("First line, with *stars* and a | bar.\n- [ ] not a list\n\n2. nor a number\n# nor a heading <b>");
    await here.getByRole("button", { name: "Save finding" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => "add" in document.activeElement.dataset);
    check("review: saved from the keyboard, a finding returns focus to Add a finding in its task", (await findings()).length === 1 && (await page.evaluate(() => document.activeElement.closest("[data-task]")?.dataset.task)) === firstId);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.tagName === "TEXTAREA");
    check("review: Enter pressed again saves nothing more: it opens an empty editor", (await findings()).length === 1 && (await page.evaluate(() => document.activeElement.value)) === "");
    await page.keyboard.press("Escape");
    await here.getByRole("button", { name: "Cancel", exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => "add" in document.activeElement.dataset);
    check("review: cancelled from the keyboard, focus is back on Add a finding and nothing was saved", (await findings()).length === 1 && (await here.locator("textarea").count()) === 0);
    await here.getByRole("button", { name: /^Delete finding/ }).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.textContent === "Keep");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => "delete" in document.activeElement.dataset);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.textContent === "Keep");
    check("review: Enter held on Delete never deletes: each press lands on Keep", (await findings()).length === 1);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => "add" in document.activeElement.dataset);
    check("review: deleted from the keyboard, focus is on Add a finding in the same task", (await findings()).length === 0 && (await page.evaluate(() => document.activeElement.closest("[data-task]")?.dataset.task)) === firstId);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.tagName === "TEXTAREA");
    check("review: and Enter pressed again deletes nothing: it opens an editor", (await page.locator("[data-confirm]").count()) === 0);
    await page.keyboard.insertText("First line, with *stars* and a | bar.\n- [ ] not a list\n\n2. nor a number\n# nor a heading <b>");
    await here.getByRole("button", { name: "Save finding" }).click();

    // Another tab changes the review: this one shows it, and neither focus nor the page moves.
    await page.getByRole("button", { name: "Finish review" }).scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Finish review" }).focus();
    const before = await page.evaluate(() => scrollY);
    const other = await page.context().newPage();
    await other.goto(`${url}/review/${slug}`, { waitUntil: "networkidle" });
    await mark(other, secondId, "Completed");
    await other.close();
    await page.bringToFront();
    await page.waitForFunction((id) => document.querySelector(`li[data-task="${id}"]`)?.dataset.status === "done", secondId);
    check("review: a change made in another tab shows here without taking focus or moving the page", before > 400 && (await page.evaluate(() => document.activeElement?.textContent?.trim())) === "Finish review" && Math.abs((await page.evaluate(() => scrollY)) - before) <= 2, `${await page.evaluate(() => document.activeElement?.textContent?.trim())} at ${await page.evaluate(() => scrollY)}, was at ${before}`);

    // Markdown: what was typed is shown as typed, and a note of several lines stays one list item.
    await page.getByRole("button", { name: "Finish review" }).click();
    await page.getByRole("button", { name: "Copy as Markdown" }).click();
    await page.getByText("Copied.", { exact: true }).waitFor();
    const md = (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/);
    const at = md.findIndex((line) => line.startsWith("   - Observation: First line"));
    check("review: the Markdown's title keeps typed punctuation as text", md[0] === "# Notes \\*with\\* \\#marks", md[0]);
    check(
      "review: a note of several lines stays one list item, line by line, and none of it becomes a list, a number or a heading",
      at > 0 &&
        md[at] === "   - Observation: First line, with \\*stars\\* and a \\| bar.\\" &&
        md[at + 1] === "     \\- \\[ \\] not a list\\" &&
        md[at + 2] === "     2\\. nor a number\\" &&
        md[at + 3] === "     \\# nor a heading \\<b\\>" &&
        !md.some((line) => /^\s*(- \[ \]|2\. nor|# nor)/.test(line)),
      md.slice(at, at + 5).join(" / "),
    );
    check("review: the same note is whole under Findings too", md.some((line, n) => line.startsWith("- First line, with") && md[n + 3]?.startsWith("  \\# nor a heading \\<b\\> (")), md.slice(-14).join(" / "));
    await page.getByRole("button", { name: `All reviews of ${title}` }).click();
    await page.getByRole("button", { name: /^Delete review/ }).click();
    await page.getByRole("button", { name: "Delete review", exact: true }).click();
    check("review: no page or console error while discarding, typing and copying", errors.length === 0, errors.join(" | "));
  });


  // Signing out leaves a review where it is, as the page says it will.
  await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, async (page) => {
    await page.goto(`${url}/review/${slug}`, { waitUntil: "networkidle" });
    await start(page, "Kept past sign-out");
    await page.goto(url, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL("**/login**");
    check("review: signing out leaves the review in the browser, as the page says", (await stored(page, slug))?.sessions?.[0]?.title === "Kept past sign-out");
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
