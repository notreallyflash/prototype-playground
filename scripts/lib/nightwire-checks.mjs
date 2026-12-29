// Nightwire's checks for check:ui: tasks, edits and looks are never lost
// without a way back, and high contrast still shows the controls. Each check
// has its own browser context, so they run side by side.
const TASKS = "trail:nightwire:tasks";
const LOOK = "trail:nightwire:look";
const LAYOUTS = [
  ["mobile", { width: 375, height: 740 }],
  ["desktop", { width: 1280, height: 800 }],
];
const SEED = [
  { id: "a", title: "Alpha", notes: "first", project: "infra", status: "todo", priority: "high" },
  { id: "b", title: "Beta", project: "infra", status: "todo", priority: "low" },
];

const row = (page, title) => page.locator(`button[aria-haspopup=dialog]`, { hasText: title });
const box = (page, title) => page.getByRole("checkbox", { name: `Done: ${title}`, exact: true });
const undo = (page) => page.getByRole("button", { name: "Undo", exact: true });
const tasks = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), TASKS);
const task = async (page, id) => (await tasks(page)).find((t) => t.id === id);
const focusedId = (page) => page.evaluate(() => document.activeElement?.id ?? "");

export async function nightwireChecks(browser, url, { check, withPage }) {
  /** Opens Nightwire with the two seeded tasks. */
  const open = (options, fn) =>
    withPage(browser, { viewport: LAYOUTS[1][1], reducedMotion: "reduce", ...options }, async (page, errors) => {
      await page.goto(`${url}/prototypes/nightwire`);
      await page.evaluate(([key, seed]) => localStorage.setItem(key, JSON.stringify(seed)), [TASKS, SEED]);
      await page.reload();
      await row(page, "Alpha").waitFor();
      await fn(page, errors);
    });
  const add = async (page, title) => {
    await page.getByLabel("New task").fill(title);
    await page.keyboard.press("Enter");
  };

  const editing = LAYOUTS.map(([label, viewport]) =>
    open({ viewport }, async (page) => {
      const name = `nightwire ${label}`;
      const dialog = page.getByRole("dialog");
      const notes = dialog.getByLabel("Notes");
      const prompt = dialog.getByText("Save your changes?");
      const closed = () => dialog.waitFor({ state: "detached" });

      await row(page, "Alpha").click();
      await notes.waitFor();
      await page.keyboard.press("Escape");
      await closed();
      check(`${name}: an untouched task closes without asking`, true);

      await row(page, "Alpha").click();
      await notes.fill("rewritten");
      await page.keyboard.press("Escape");
      await prompt.waitFor();
      check(`${name}: Escape with unsaved edits asks first`, (await notes.inputValue()) === "rewritten");
      const buttons = await dialog.getByRole("group", { name: "Save your changes?" }).getByRole("button").all();
      await page.waitForTimeout(300);
      const sizes = await Promise.all(buttons.map((b) => b.boundingBox()));
      check(`${name}: its three buttons are on screen and at least 44px`, sizes.length === 3 && sizes.every((s) => s && s.height >= 44 && s.width >= 44 && s.x >= 0 && s.x + s.width <= viewport.width && s.y + s.height <= viewport.height), JSON.stringify(sizes));
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      check(`${name}: a second Escape goes back to the edits`, (await notes.inputValue()) === "rewritten" && !(await notes.evaluate((el) => !!el.closest("[inert]"))));

      await dialog.getByRole("button", { name: "Close" }).click();
      await prompt.waitFor();
      await dialog.getByRole("button", { name: "Discard" }).click();
      await closed();
      check(`${name}: Discard leaves the task as it was`, (await task(page, "a")).notes === "first");

      await row(page, "Alpha").click();
      await notes.fill("kept");
      await page.mouse.click(5, 5); // the backdrop
      await prompt.waitFor();
      await dialog.getByRole("group", { name: "Save your changes?" }).getByRole("button", { name: "Save" }).click();
      await closed();
      check(`${name}: pressing outside asks, and Save keeps the edits`, (await task(page, "a")).notes === "kept");
    }),
  );

  await Promise.all([
    ...editing,

    open({}, async (page) => {
      await row(page, "Alpha").click();
      await page.getByRole("dialog").getByLabel("Notes").fill("half done");
      let asked = null;
      page.once("dialog", (d) => ((asked = d.type()), d.dismiss()));
      await page.close({ runBeforeUnload: true });
      await page.waitForTimeout(500);
      check("nightwire: closing the tab with unsaved edits asks", asked === "beforeunload" && !page.isClosed(), String(asked));
    }),

    open({}, async (page) => {
      await page.getByRole("button", { name: "#infra", exact: true }).click();
      await row(page, "Alpha").click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Project").fill("launch");
      await dialog.locator("form button[type=submit]").click();
      await dialog.waitFor({ state: "detached" });
      check("nightwire: a task edited out of the filter stays in view", await row(page, "Alpha").isVisible());
      await row(page, "Alpha").click();
      await dialog.getByText("Done", { exact: true }).click();
      await dialog.locator("form button[type=submit]").click();
      await dialog.waitFor({ state: "detached" });
      check("nightwire: focus follows a task whose edit moved it", (await focusedId(page)) === "edit-a", await focusedId(page));
      check("nightwire: Done from the edit panel can be undone", await undo(page).isVisible());
      await undo(page).click();
      const after = await task(page, "a");
      check("nightwire: undoing it keeps the earlier edit", after.status === "todo" && after.project === "launch", JSON.stringify(after));
    }),

    open({}, async (page) => {
      await box(page, "Alpha").click();
      await add(page, "Gamma");
      await row(page, "Gamma").waitFor();
      check("nightwire: Undo survives adding another task", await undo(page).isVisible());
      await undo(page).click();
      check("nightwire: undo reopens the task and keeps the new one", (await task(page, "a")).status === "todo" && (await tasks(page)).some((t) => t.title === "Gamma"));

      await row(page, "Beta").click();
      await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
      await undo(page).waitFor();
      await undo(page).focus();
      await page.waitForTimeout(8600);
      check("nightwire: Undo waits while it has focus", await undo(page).isVisible());
      await undo(page).click();
      check("nightwire: a deleted task comes back", await row(page, "Beta").isVisible());
      await box(page, "Beta").click();
      await undo(page).waitFor();
      await page.mouse.move(640, 300);
      await page.waitForTimeout(8600);
      check("nightwire: left alone, Undo goes after 8 seconds", (await undo(page).count()) === 0);
    }),

    open({}, async (page) => {
      const other = await page.context().newPage();
      await other.goto(`${url}/prototypes/nightwire`);
      await row(page, "Alpha").click();
      await page.getByRole("dialog").getByLabel("Notes").fill("from this tab");
      await box(other, "Alpha").click();
      await box(page, "Alpha").and(page.locator("[aria-checked=true]")).waitFor({ state: "attached" }).catch(() => {});
      await page.locator("[role=dialog] form button[type=submit]").click();
      await page.getByRole("dialog").waitFor({ state: "detached" });
      const merged = await task(page, "a");
      check("nightwire: an edit keeps what another tab changed", merged.status === "done" && merged.notes === "from this tab", JSON.stringify(merged));
    }),

    open({}, async (page) => {
      await page.evaluate(() => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (window.full) throw new DOMException("full", "QuotaExceededError");
          return set.call(this, key, value);
        };
        window.full = true;
      });
      await add(page, "Not lost");
      const warning = page.getByText("Not saved:");
      await warning.waitFor();
      check("nightwire: with storage full, a new task stays and it says so", await row(page, "Not lost").isVisible());
      await page.evaluate(() => (window.full = false));
      await add(page, "Another");
      await warning.waitFor({ state: "detached" });
      check("nightwire: once there is room, everything is saved", (await tasks(page)).length === 4);
    }),

    open({ forcedColors: "active" }, async (page) => {
      const drawn = await page.evaluate(() => {
        const layers = (el) => ["::before", "::after"].map((layer) => getComputedStyle(el, layer).backgroundColor);
        return ["check", "field", "chip", "row"].map((id) => [id, ...layers(document.querySelector(`[data-part=${id}]`))]);
      });
      check("nightwire: high contrast draws every component's outline", drawn.every(([, line, fill]) => line !== fill), JSON.stringify(drawn));
      await box(page, "Alpha").click();
      const tick = await box(page, "Alpha").locator("[data-part=check]").evaluate((el) => [getComputedStyle(el, "::after").backgroundColor, getComputedStyle(el.querySelector("svg")).color]);
      check("nightwire: high contrast shows the tick", tick[0] !== tick[1], tick.join(" "));
      const chips = await page.locator("[data-part=chip]").evaluateAll((els) => els.map((el) => getComputedStyle(el, "::before").backgroundColor));
      check("nightwire: high contrast marks the selected filter", chips[0] !== chips[1], chips.join(" "));
    }),

    ...LAYOUTS.map(([label, viewport]) =>
      withPage(browser, { viewport, reducedMotion: "reduce" }, async (page) => {
        const look = () => page.evaluate((key) => localStorage.getItem(key), LOOK);
        const press = (name) => page.getByRole("button", { name, exact: true }).click();
        await page.goto(`${url}/prototypes/nightwire-tuner`);
        await page.getByRole("checkbox").first().waitFor();
        if (label === "mobile") await press("Controls");
        await press("Design system");
        await press("Infrared");
        await press("Element");
        await press("Hexagon");
        const made = await look();
        await press("Randomize");
        await press("Randomize");
        await press("Reset");
        check(`nightwire-tuner ${label}: Reset still clears the look`, (await look()) === null);
        await press("Undo Reset");
        await press("Undo Randomize");
        await press("Undo Randomize");
        check(`nightwire-tuner ${label}: Undo brings back a look made by hand`, (await look()) === made);
      }),
    ),
  ]);
}
