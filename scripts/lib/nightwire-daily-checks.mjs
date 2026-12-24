// Nightwire's everyday flow for check:ui: late tasks first and easy to move,
// quick add's removable interpretation, search, clearing samples, and how much
// of a phone's first screen is tasks. Each check has its own browser context.
const TASKS = "trail:nightwire:tasks";
const PHONE = { width: 375, height: 740 };
const TABLET = { width: 820, height: 1100 };
const DESKTOP = { width: 1280, height: 800 };

/** Runs in the page: its own calendar day, `count` days from today. */
const dayIn = (page, count) =>
  page.evaluate((n) => {
    const date = new Date();
    date.setDate(date.getDate() + n);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
  }, count);

const row = (page, title) => page.locator("button[aria-haspopup=dialog]", { hasText: title });
const button = (page, name) => page.getByRole("button", { name, exact: true });
const section = (page, name) => page.getByRole("region", { name });
const tasks = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), TASKS);
const named = async (page, title) => (await tasks(page)).find((t) => t.title === title);
/** With animations on, a change lands a frame or more after its press. */
async function dueBecomes(page, title, count) {
  const day = await dayIn(page, count);
  for (let i = 0; i < 40; i++) {
    if ((await named(page, title))?.due === day) return true;
    await page.waitForTimeout(50);
  }
  return false;
}
const titles = (page) => page.locator("[data-part=row] button[aria-haspopup=dialog] > span:first-child > span:first-child").allInnerTexts();
const smallButtons = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("main button, main input, [role=menuitem]")]
      .filter((el) => el.checkVisibility() && !el.closest("[inert]"))
      .map((el) => ({ name: el.getAttribute("aria-label") ?? el.textContent, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
      .map(({ name, box }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`),
  );

export async function nightwireDailyChecks(browser, url, { check, withPage }) {
  const address = `${url}/prototypes/nightwire`;
  /** Opens Nightwire, with these tasks or as a first visit. `due` is days from today. */
  const open = (options, seed, fn) =>
    withPage(browser, { viewport: DESKTOP, reducedMotion: "reduce", ...options }, async (page) => {
      await page.goto(address);
      await page.getByRole("heading", { name: "Nightwire", level: 1 }).waitFor();
      if (seed) {
        const list = await Promise.all(seed.map(async ({ due, ...task }, index) => ({ id: `t${index}`, status: "todo", priority: "medium", ...task, due: due === undefined ? null : await dayIn(page, due) })));
        await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [TASKS, list]);
        await page.reload();
        await row(page, seed[0].title).waitFor();
      }
      await fn(page);
    });

  const LATE = [
    { title: "Plain" },
    { title: "Started late", due: -1, status: "doing" },
    { title: "Oldest", due: -9 },
    { title: "Doing", due: 1, status: "doing" },
  ];

  await Promise.all([
    ...[["phone", PHONE], ["desktop", DESKTOP]].map(([label, viewport]) =>
      // With animations on the desktop, where focus has to outlast them.
      open({ viewport, reducedMotion: label === "phone" ? "reduce" : "no-preference" }, LATE, async (page) => {
        const name = `nightwire ${label}`;
        check(`${name}: overdue tasks come first, started or not`, (await titles(page)).join() === "Oldest,Started late,Doing,Plain", (await titles(page)).join());

        await button(page, "Reschedule: Oldest").click();
        await page.getByRole("menuitem", { name: /^Tomorrow/ }).waitFor();
        const small = await smallButtons(page);
        check(`${name}: rows and the reschedule menu have 44px targets`, small.length === 0, small.join(" | "));
        await page.getByRole("menuitem", { name: /^Tomorrow/ }).click();
        await page.getByRole("menu").waitFor({ state: "detached" });
        check(`${name}: two presses move a late task`, await dueBecomes(page, "Oldest", 1));
        await page.waitForFunction(() => document.activeElement?.id === "edit-t2", null, { timeout: 2000 }).catch(() => {});
        check(`${name}: focus follows the moved task`, await row(page, "Oldest").evaluate((el) => el === document.activeElement), await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
        await button(page, "Undo").click();
        check(`${name}: moving it can be undone`, await dueBecomes(page, "Oldest", -9));

        await button(page, "Reschedule all").click();
        await page.getByRole("menuitem", { name: /^Today/ }).click();
        await page.getByText("Moved 2 tasks to today").waitFor();
        check(`${name}: Reschedule all clears the overdue section`, (await section(page, "Overdue").count()) === 0);
        await button(page, "Undo").click();
        await section(page, "Overdue").waitFor();
        check(`${name}: and is undone in one press`, (await dueBecomes(page, "Started late", -1)) && (await dueBecomes(page, "Oldest", -9)));

        await button(page, "Reschedule: Oldest").click();
        await page.getByRole("menuitem", { name: "Pick a date…" }).click();
        await page.getByRole("dialog").waitFor();
        await page.waitForFunction(() => document.activeElement?.id === "nightwire-due", null, { timeout: 2000 }).catch(() => {});
        check(`${name}: Pick a date opens the panel on its date`, await page.locator("#nightwire-due").evaluate((el) => el === document.activeElement), await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
      }),
    ),

    open({}, LATE, async (page) => {
      await button(page, "Reschedule: Oldest").focus();
      await page.keyboard.press("Enter");
      // Focus enters the menu a moment after it appears; keys pressed before that go to its button.
      await page.waitForFunction(() => document.activeElement?.closest("[role=menu]"));
      await page.keyboard.press("End");
      await page.keyboard.press("Enter");
      await page.getByRole("menu").waitFor({ state: "detached" });
      check("nightwire: the reschedule menu works from the keyboard", (await named(page, "Oldest")).due === null);
    }),

    ...[["phone", PHONE], ["desktop", DESKTOP]].map(([label, viewport]) =>
      open({ viewport }, [{ title: "Plain", project: "launch" }], async (page) => {
        const name = `nightwire ${label}`;
        const field = page.getByLabel("New task");
        const chip = (text) => page.getByRole("group", { name: "Understood from the line" }).getByRole("button", { name: text });

        await field.fill("Call Sam tomorrow !high #infra");
        await chip(/^Due tomorrow/).waitFor();
        await page.waitForTimeout(250);
        const small = await smallButtons(page);
        check(`${name}: what quick add understood shows as 44px buttons`, (await chip(/./).count()) === 3 && small.length === 0, small.join(" | "));
        await chip(/^Due tomorrow/).click();
        check(`${name}: a rejected day keeps the typed line and the field's focus`, (await field.inputValue()) === "Call Sam tomorrow !high #infra" && (await field.evaluate((el) => el === document.activeElement)));
        await page.keyboard.press("Enter");
        await row(page, "Call Sam tomorrow").waitFor();
        const kept = await named(page, "Call Sam tomorrow");
        check(`${name}: and its words stay in the title`, kept?.due === null && kept.priority === "high" && kept.project === "infra", JSON.stringify(kept));

        await field.fill("Call Sam tomorrow");
        check(`${name}: the next line starts afresh`, (await chip(/^Due tomorrow/).getAttribute("aria-pressed")) === "true");
        await field.fill("Get some sun");
        check(`${name}: an ambiguous day is only offered`, (await chip(/^Due/).getAttribute("aria-pressed")) === "false");
        await page.keyboard.press("Enter");
        await row(page, "Get some sun").waitFor();
        check(`${name}: and changes nothing if ignored`, (await named(page, "Get some sun"))?.due === null);
        await field.fill("Swim sun");
        await chip(/^Due/).click();
        await page.keyboard.press("Enter");
        await row(page, "Swim").waitFor();
        check(`${name}: an accepted offer sets the day`, Boolean((await named(page, "Swim"))?.due));

        await button(page, "#launch").click();
        await field.fill("Order cake");
        await chip(/^#launch, from the filter/).click();
        await page.keyboard.press("Enter");
        await row(page, "Order cake").waitFor();
        check(`${name}: the filter's project is shown and can be left out`, (await named(page, "Order cake")).project === null);
      }),
    ),

    open({ viewport: PHONE }, [
      { title: "Book Café Zoë", project: "launch", notes: "Ask for the window table." },
      { title: "Pay the rent", project: "home" },
      { title: "Window cleaning", project: "home", status: "done" },
    ], async (page) => {
      check("nightwire: a task with notes says so", (await row(page, "Café").getByText("Has notes").count()) === 1 && (await row(page, "rent").getByText("Has notes").count()) === 0);
      await button(page, "Search").click();
      const field = page.getByLabel("Search tasks");
      check("nightwire: Search opens with the field focused", await field.evaluate((el) => el === document.activeElement));
      await field.fill("zoe cafe");
      check("nightwire: search ignores order, case and accents", (await titles(page)).join() === "Book Café Zoë" && (await page.locator("mark").allInnerTexts()).join() === "Café,Zoë");
      await field.fill("window");
      check("nightwire: search finds notes and shows the line", (await titles(page)).length === 2 && (await row(page, "Café").getByText("Ask for the window table.").isVisible()));
      await page.keyboard.press("Escape");
      check("nightwire: Escape closes search and shows everything", (await titles(page)).length === 3 && (await button(page, "Search").evaluate((el) => el === document.activeElement)));

      await button(page, "#launch").click();
      await button(page, "Search").click();
      await field.fill("rent");
      check("nightwire: matches outside the filter are mentioned", (await titles(page)).length === 0 && (await button(page, "Show 1 more outside the filter").isVisible()));
      await button(page, "Show 1 more outside the filter").click();
      await row(page, "rent").waitFor();
      await page.getByLabel("New task").fill("Something new");
      await page.keyboard.press("Enter");
      await row(page, "Something new").waitFor();
      check("nightwire: a task added while searching is shown", (await field.inputValue()) === "");
    }),

    open({}, null, async (page) => {
      await row(page, "Osaka").click();
      await page.getByRole("dialog").getByLabel("Notes").fill("Mine now");
      await page.locator("[role=dialog] form button[type=submit]").click();
      await page.getByRole("dialog").waitFor({ state: "detached" });
      await page.getByLabel("New task").fill("My own");
      await page.keyboard.press("Enter");
      await row(page, "My own").waitFor();
      await button(page, "Clear samples").click();
      await page.getByText("Cleared 12 sample tasks").waitFor();
      check("nightwire: clearing samples keeps your tasks and samples you edited", (await tasks(page)).map((t) => t.title).sort().join() === "My own,Trace the packet loss on the Osaka relay");
      check("nightwire: the samples line goes with them", (await button(page, "Clear samples").count()) === 0);
      await button(page, "Undo").click();
      check("nightwire: clearing samples can be undone", (await tasks(page)).length === 14);
    }),

    ...["dark", "light"].flatMap((colorScheme) =>
      [["phone", PHONE], ["tablet", TABLET], ["desktop", DESKTOP]].map(([label, viewport]) =>
        open({ viewport, colorScheme }, Array.from({ length: 18 }, (_, i) => ({ title: `A fairly long task title to wrap, number ${i}`, project: `project-${i}`, due: i - 2, notes: "n" })), async (page) => {
          const name = `nightwire ${label} ${colorScheme}`;
          await page.getByLabel("New task").fill("Something with a long project name fri !high #a-very-long-project-name");
          await page.waitForTimeout(250);
          check(`${name}: no sideways scrolling with many projects`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          const small = await smallButtons(page);
          check(`${name}: every target is at least 44px`, small.length === 0, small.join(" | "));
          await page.getByLabel("New task").fill("");
          await page.waitForTimeout(250);
          if (label !== "phone") return;
          // Trail's own header takes the first 64px or so.
          const top = await page.locator("[data-part=row]").first().evaluate((el) => el.getBoundingClientRect().top - document.querySelector("main").getBoundingClientRect().top);
          check(`${name}: the first task starts within 360px, whatever the number of projects`, top <= 360, String(top));
        }),
      ),
    ),
  ]);
}
