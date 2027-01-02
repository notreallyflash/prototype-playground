// Nightwire's everyday flow for check:ui: late tasks first and easy to move,
// quick add's removable interpretation, search, clearing samples, and how much
// of a phone's first screen is tasks. Each check has its own browser context.
const TASKS = "trail:nightwire:tasks";
const PHONE = { width: 375, height: 740 };
const TABLET = { width: 820, height: 1100 };
const DESKTOP = { width: 1280, height: 800 };

/** Kuwait's day by the page's clock, `count` days from today. Worked out without the app's code: Kuwait is three hours ahead of UTC all year. */
const dayIn = (page, count) => page.evaluate((n) => new Date(Date.now() + 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10), count);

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
  /** Opens Nightwire, with these tasks or as a first visit. `due` is days from today. `clock` sets the page's time first. */
  const open = ({ clock, ...options }, seed, fn) =>
    withPage(browser, { viewport: DESKTOP, reducedMotion: "reduce", ...options }, async (page) => {
      await clock?.(page);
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

        await button(page, "Move to another day: Oldest").click();
        await page.getByRole("menuitem", { name: /^Tomorrow/ }).waitFor();
        // Measured once it has finished opening.
        await page.waitForFunction(() => document.querySelector("[role=menu]").getAnimations({ subtree: true }).length === 0);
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

        await button(page, "Move to another day: Oldest").click();
        await page.getByRole("menuitem", { name: "Pick a date…" }).click();
        await page.getByRole("dialog").waitFor();
        await page.waitForFunction(() => document.activeElement?.id === "nightwire-due", null, { timeout: 2000 }).catch(() => {});
        check(`${name}: Pick a date opens the panel on its date`, await page.locator("#nightwire-due").evaluate((el) => el === document.activeElement), await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
      }),
    ),

    ...[["phone", PHONE], ["desktop", DESKTOP]].map(([label, viewport]) =>
      open({ viewport }, [{ title: "Someday" }, { title: "Later", due: 3 }, { title: "Small now", due: 0, priority: "low" }, { title: "Big now", due: 0, priority: "high" }], async (page) => {
        const name = `nightwire ${label}`;
        const headings = async () => (await page.getByRole("region", { name: "Tasks" }).getByRole("heading").allInnerTexts()).map((text) => text.replace(/\s+/g, " ")).join();
        check(`${name}: today's tasks come before later and undated ones, high priority first`, (await headings()) === "Today 2,Coming up 1,No date 1" && (await titles(page)).join() === "Big now,Small now,Later,Someday", `${await headings()}: ${await titles(page)}`);
        for (const [title, day] of [["Big now", "Tomorrow"], ["Small now", "Tomorrow"]]) {
          await button(page, `Move to another day: ${title}`).click();
          await page.getByRole("menuitem", { name: new RegExp(`^${day}`) }).click();
          await page.getByRole("menu").waitFor({ state: "detached" });
        }
        check(`${name}: with nothing due today, Today says so`, (await headings()) === "Today,Coming up 3,No date 1" && (await page.getByText("Nothing is due today.").isVisible()), await headings());
        await button(page, "Move to another day: Someday").click();
        await page.getByRole("menuitem", { name: /^Today/ }).click();
        await section(page, "Today").getByText("Someday").waitFor();
        await page.waitForFunction(() => document.activeElement?.id === "edit-t0", null, { timeout: 2000 }).catch(() => {});
        check(`${name}: a task brought forward is under Today, with focus`, (await headings()) === "Today 1,Coming up 3" && (await row(page, "Someday").evaluate((el) => el === document.activeElement)), await headings());
        await page.locator("[data-day]").nth(1).click();
        check(`${name}: one chosen day has a single To do section`, (await headings()) === "To do 2", await headings());
      }),
    ),

    // Each section's number, and the week's, count the same tasks, whatever is filtered or started.
    open({}, [{ title: "Late", due: -3, project: "home" }, { title: "Ready", due: 0, project: "home", priority: "high" }, { title: "Started", due: 0, status: "doing", project: "work" }, { title: "Next", due: 1, project: "work" }], async (page) => {
      const list = page.getByRole("region", { name: "Tasks" });
      const headings = async () => (await list.getByRole("heading").allInnerTexts()).map((text) => text.replace(/\s+/g, " ")).join();
      const today = page.locator("[data-day]").first();
      check("nightwire: today holds every task due today, started ones first and marked", (await headings()) === "Overdue 1,Today 2,Coming up 1" && (await titles(page)).join() === "Late,Started,Ready,Next" && (await list.getByText("In progress", { exact: true }).count()) === 1, `${await headings()}: ${await titles(page)}`);
      check("nightwire: the week counts today's and overdue tasks alike", /, 3 tasks, 1 overdue$/.test(await today.getAttribute("aria-label")), await today.getAttribute("aria-label"));
      check("nightwire: overdue is the only word for it", (await list.getByText("3 days overdue").count()) === 1 && (await page.getByText("Overdue", { exact: true }).count()) >= 1 && !/\blate\b/.test(await page.locator("main").innerText()));
      await button(page, "#work").click();
      check("nightwire: with a project chosen, the week and the count cover only it", /, 1 task$/.test(await today.getAttribute("aria-label")) && (await page.getByText("2 open", { exact: true }).count()) === 1, await today.getAttribute("aria-label"));
      await today.click();
      await button(page, "Show all days").waitFor();
      check("nightwire: and pressing the day shows just that many", (await titles(page)).join() === "Started" && (await headings()) === "Today 1", `${await headings()}: ${await titles(page)}`);
    }),

    // A saved edit says so, and can be taken back like any other change.
    open({}, [{ title: "Original", notes: "keep me", due: 0 }], async (page) => {
      const dialog = page.getByRole("dialog");
      const save = async (label, value) => {
        await page.locator("button[aria-haspopup=dialog][id=edit-t0]").click();
        await dialog.getByLabel(label).fill(value);
        await dialog.locator("form button[type=submit]").click();
        await dialog.waitFor({ state: "detached" });
      };
      await save("Title", "Oops");
      check("nightwire: a saved edit says so", await page.getByText("Saved: Oops").isVisible());
      await button(page, "Undo").click();
      await row(page, "Original").waitFor();
      check("nightwire: and can be undone", (await named(page, "Original"))?.notes === "keep me");
      const day = await dayIn(page, -2);
      await save("Due", day);
      const [weekday, date] = await page.evaluate((d) => ["weekday", "day"].map((part) => new Intl.DateTimeFormat("en-GB", { [part]: part === "day" ? "numeric" : "short", timeZone: "UTC" }).format(new Date(d))), day);
      check("nightwire: a day picked in the panel says where the task went, past days by date", await page.getByText(new RegExp(`^Moved to ${weekday} ${date} \\w+: Original$`)).isVisible(), await page.locator("[role=status]").last().innerText());
    }),

    open({}, LATE, async (page) => {
      await button(page, "Move to another day: Oldest").focus();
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
      await page.getByText("Cleared 14 sample tasks").waitFor();
      check("nightwire: clearing samples keeps your tasks and samples you edited", (await tasks(page)).map((t) => t.title).sort().join() === "My own,Trace the packet loss on the Osaka relay");
      check("nightwire: the samples line goes with them", (await button(page, "Clear samples").count()) === 0);
      await button(page, "Undo").click();
      check("nightwire: clearing samples can be undone", (await tasks(page)).length === 16);
    }),

    // The first visit's guide: each step ticks itself off when it is really done.
    open({ reducedMotion: "no-preference" }, null, async (page) => {
      const guide = section(page, "Three things to try");
      const week = page.getByRole("group", { name: "Next seven days" });
      await button(page, "Fill in an example").click();
      const field = page.getByLabel("New task");
      check("nightwire: the guide's example lands in the field, ready to add", (await field.inputValue()) !== "" && (await field.evaluate((el) => el === document.activeElement)));
      await page.keyboard.press("Enter");
      await row(page, "Call the printer").waitFor();
      check("nightwire: adding says what was added and for when", await page.getByText("Added “Call the printer” for tomorrow in #launch").first().isVisible());
      await week.getByRole("button").first().focus();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Enter");
      await button(page, "Show all days").waitFor();
      check("nightwire: arrow keys reach a day, and Enter shows only it", (await titles(page)).join() === "Call the printer,Cut the cold start below 400 ms", (await titles(page)).join());
      check("nightwire: a chosen day is named in the field", /tomorrow/.test(await field.getAttribute("placeholder")));
      await button(page, "Show all days").click();
      await guide.waitFor(); // it steps aside while a day is chosen
      check("nightwire: the guide ticks off what was tried", (await guide.getByText("Tried:").count()) === 2);

      // Dragged from its title, onto the last day.
      await row(page, "Call the printer").scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      const from = await row(page, "Call the printer").boundingBox();
      const to = await week.getByRole("button").nth(6).boundingBox();
      await page.mouse.move(from.x + 40, from.y + 20);
      await page.mouse.down();
      await page.mouse.move(from.x, from.y - 20, { steps: 4 });
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
      await page.mouse.up();
      check("nightwire: a task dragged onto a day moves there", await dueBecomes(page, "Call the printer", 6));
      check("nightwire: and the drag doesn't open the task", (await page.getByRole("dialog").count()) === 0);
      await section(page, "That’s all there is to it").waitFor();
      check("nightwire: with every step tried, the guide says so", await section(page, "That’s all there is to it").isVisible());
      await button(page, "Undo").click();
      check("nightwire: a drag can be undone", await dueBecomes(page, "Call the printer", 1));
      await row(page, "Call the printer").click();
      await page.getByRole("dialog").waitFor();
      check("nightwire: a press after a drag still opens the task", true);
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "detached" });
      await button(page, "Hide the guide").click();
      await page.getByText("sample tasks to try things on").waitFor();
      await page.reload();
      await row(page, "Call the printer").waitFor();
      check("nightwire: a hidden guide stays hidden", (await button(page, "Hide the guide").count()) === 0);
    }),

    open({ viewport: PHONE }, null, async (page) => {
      const today = await section(page, "Tasks").getByRole("region", { name: /^Today/ }).locator("[data-part=row]").first().boundingBox();
      check("nightwire phone: a first visit's first screen reaches today's tasks", today.y + today.height <= PHONE.height, String(today.y + today.height));
      const example = button(page, "Fill in an example");
      check("nightwire phone: the guide waits in one line", !(await example.isVisible()));
      await button(page, "Show").click();
      await example.waitFor();
      check("nightwire phone: and opens in place", (await button(page, "Show less").getAttribute("aria-expanded")) === "true");
      await button(page, "Show less").click();
      await example.waitFor({ state: "hidden" });
      await page.getByRole("group", { name: "Next seven days" }).getByRole("button").nth(1).click();
      await button(page, "Show all days").waitFor();
      const box = await row(page, "Cut the cold start").boundingBox();
      check("nightwire phone: on a first visit, pressing a day shows its tasks on screen", box.y + box.height < PHONE.height, String(box.y));
    }),

    open({}, [{ title: "First", due: 0 }, { title: "Second", due: 0 }, { title: "Later", due: 2, status: "done" }], async (page) => {
      await row(page, "First").focus();
      await page.keyboard.press("ArrowDown");
      check("nightwire: Down goes to the next task", await row(page, "Second").evaluate((el) => el === document.activeElement));
      await button(page, "Start: Second").hover();
      const tip = page.getByText("Start: mark as in progress");
      await tip.waitFor();
      check("nightwire: pointing at Start says what it does", await tip.isVisible());
      await page.mouse.move(5, 5);
      await button(page, "Move to another day: Second").click();
      await page.getByRole("menuitem", { name: /^Tomorrow/ }).waitFor();
      check("nightwire: any open task can move, and isn't offered its own day", (await page.getByRole("menuitem", { name: /^Today/ }).count()) === 0 && (await page.getByRole("menuitem", { name: /^Tomorrow/ }).count()) === 1);
      await page.keyboard.press("Escape");
      const days = page.getByRole("group", { name: "Next seven days" }).getByRole("button");
      await days.nth(2).click();
      await page.getByText("All clear").waitFor();
      check("nightwire: a day with everything done says so", await page.getByText("All clear").isVisible());
      await days.nth(4).click();
      await button(page, "Add a task").click();
      await page.keyboard.type("Fifth day");
      await page.keyboard.press("Enter");
      await row(page, "Fifth day").waitFor();
      check("nightwire: a task added from an empty day is due that day", await dueBecomes(page, "Fifth day", 4));
    }),

    // Whatever the device is set to, the day is Kuwait's. In each zone but the last, these moments fall on another day there.
    ...[
      ["UTC", "2026-12-30T21:00:00Z", "2026-12-31", "2027-01-01"],
      ["Europe/London", "2026-12-31T21:00:00Z", "2027-01-01", "2027-01-02"],
      ["Europe/London", "2027-06-30T23:30:00+01:00", "2027-07-01", "2027-07-02"],
      ["America/New_York", "2026-12-31T04:30:00Z", "2026-12-31", "2027-01-01"],
      ["Asia/Dubai", "2026-12-31T20:59:59Z", "2026-12-31", "2027-01-01"],
      ["Asia/Tokyo", "2026-12-31T16:00:00Z", "2026-12-31", "2027-01-01"],
      ["Asia/Kuwait", "2026-12-31T21:00:00Z", "2027-01-01", "2027-01-02"],
    ].map(([timezoneId, at, today, tomorrow]) =>
      open({ timezoneId, clock: (page) => page.clock.setFixedTime(new Date(at)) }, [{ title: "Late", due: -1 }, { title: "Now", due: 0 }, { title: "Soon", due: 1 }], async (page) => {
        const name = `nightwire in ${timezoneId} at ${at}`;
        const has = (heading, title) => section(page, heading).getByRole("checkbox", { name: `Done: ${title}` }).count();
        check(`${name}: tasks are filed by Kuwait's day`, (await has("Overdue", "Late")) + (await has("Today", "Now")) + (await has("Coming up", "Soon")) === 3);
        const week = await page.locator("[data-day]").evaluateAll((days) => days.map((day) => day.dataset.day));
        check(`${name}: the week starts on Kuwait's today`, week.length === 7 && week[0] === today && week[1] === tomorrow, week.join(" "));
        await page.getByLabel("New task").fill("Call Sam tomorrow");
        await page.keyboard.press("Enter");
        await row(page, "Call Sam").waitFor();
        const added = (await named(page, "Call Sam"))?.due;
        check(`${name}: "tomorrow" is saved as Kuwait's`, added === tomorrow, added);
        await button(page, "Move to another day: Late").click();
        await page.getByRole("menuitem", { name: /^Today/ }).click();
        await section(page, "Today").getByRole("checkbox", { name: "Done: Late" }).waitFor();
        const moved = (await named(page, "Late"))?.due;
        check(`${name}: a task moved to Today is saved as Kuwait's`, moved === today, moved);
      }),
    ),

    // Kuwait's week starts on Sunday. On the first of these moments it is still Thursday in New York, and on the last already Sunday in Tokyo.
    ...[
      ["Thursday", "Asia/Kuwait", "2026-12-31T09:00:00Z", "Sun 3", "2027-01-03"],
      ["Friday", "America/New_York", "2026-12-31T21:30:00Z", "Sun 3", "2027-01-03"],
      ["Saturday", "Asia/Tokyo", "2027-01-02T16:00:00Z", null, "2027-01-03"],
      ["Sunday", "Asia/Kuwait", "2027-01-03T09:00:00Z", "Sun 10", "2027-01-10"],
    ].map(([weekday, timezoneId, at, label, sunday]) =>
      open({ timezoneId, clock: (page) => page.clock.setFixedTime(new Date(at)) }, [{ title: "Late", due: -1 }, { title: "Kept", due: 2 }], async (page) => {
        const name = `nightwire on a ${weekday} in Kuwait`;
        const kept = (await named(page, "Kept")).due;
        await page.getByLabel("New task").fill("Call Sam next week");
        await page.keyboard.press("Enter");
        await row(page, "Call Sam").waitFor();
        const added = (await named(page, "Call Sam"))?.due;
        await button(page, "Move to another day: Late").click();
        const item = page.getByRole("menuitem", { name: /^Next week/ });
        await page.getByRole("menuitem", { name: /^Today/ }).waitFor();
        const shown = (await item.count()) ? (await item.innerText()).replace(/\s+/g, " ") : null;
        check(`${name}: "next week" is the coming Sunday, typed and in the menu`, added === sunday && shown === (label && `Next week ${label}`), `${added}, ${shown}`);
        // On a Saturday, that Sunday is Tomorrow.
        await (label ? item : page.getByRole("menuitem", { name: /^Tomorrow/ })).click();
        await page.waitForFunction(([key, day]) => JSON.parse(localStorage.getItem(key)).find((t) => t.title === "Late").due === day, [TASKS, sunday], { timeout: 5000 }).catch(() => {});
        const [moved, days] = [(await named(page, "Late")).due, await page.locator("[data-day]").evaluateAll((all) => all.map((day) => day.dataset.day))];
        check(`${name}: the task moves there, onto that day of the week strip, and others stay`, moved === sunday && days.includes(sunday) === (weekday !== "Sunday") && (await named(page, "Kept")).due === kept, `${moved}, ${days}`);
      }),
    ),

    // Stopped a second before midnight, so neither the 30-second check nor a return to the tab can be what moves the day on.
    // The clock starts three minutes early and runs while the page loads: on a busy computer a 24-second start was used up before the stop, and stopping in the past throws.
    open({ timezoneId: "America/New_York", clock: (page) => page.clock.install({ time: new Date("2026-12-31T20:57:00Z") }) }, [{ title: "Now", due: 0 }, { title: "Soon", due: 1 }], async (page) => {
      const saved = await tasks(page);
      const first = () => page.locator("[data-day]").first().getAttribute("data-day");
      await page.clock.pauseAt(new Date("2026-12-31T20:59:59Z"));
      const before = await first();
      await page.clock.runFor(1100);
      await section(page, "Overdue").waitFor({ timeout: 5000 }).catch(() => {});
      check("nightwire: an open page moves on at midnight in Kuwait, into the new year", before === "2026-12-31" && (await first()) === "2027-01-01", `${before} ${await first()}`);
      check("nightwire: then today's task is overdue and tomorrow's is today's", (await section(page, "Overdue").getByRole("checkbox", { name: "Done: Now" }).count()) + (await section(page, "Today").getByRole("checkbox", { name: "Done: Soon" }).count()) === 2);
      check("nightwire: and nothing saved has changed", JSON.stringify(await tasks(page)) === JSON.stringify(saved));
    }),

    // A wide screen is used: the list grows, a long title still wraps at a readable length, and nothing runs off the side.
    ...[[1024, 580], [1280, 800], [1440, 900], [1920, 900]].map(([width, least]) =>
      open({ viewport: { width, height: 900 } }, [{ title: "A long title that keeps going well past what anyone reads in one line, ".repeat(2).trim(), due: 0, project: "launch" }], async (page) => {
        const at = await page.evaluate(() => {
          const range = document.createRange();
          range.selectNodeContents(document.querySelector("[data-part=row] button[aria-haspopup=dialog] > span"));
          const size = (selector) => document.querySelector(selector).getBoundingClientRect().width;
          return { list: size("[data-part=row]"), day: size("[data-day]"), line: Math.max(...[...range.getClientRects()].map((box) => box.width)), over: document.documentElement.scrollWidth - innerWidth };
        });
        check(`nightwire at ${width}px: the list uses the width, with readable lines`, at.list >= least && at.day >= 44 && at.line <= 720 && at.over <= 0, JSON.stringify(at));
      }),
    ),

    open({}, Array.from({ length: 8 }, (_, i) => ({ title: `Busy ${i}`, due: 1 })), async (page) => {
      check("nightwire: a day with more tasks than blocks says how many more", (await page.getByRole("group", { name: "Next seven days" }).getByRole("button").nth(1).innerText()).startsWith("+4"));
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
