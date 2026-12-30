// Nightwire Tuner's checks for check:ui: select an element in the preview,
// change it, see it change, and get back. They measure what the preview
// draws, never only what was stored.
import { BASE, ELEMENTS, TEXT_IN, VARIANTS } from "../../app/prototypes/nightwire-tuner/elements.mjs";

const DESIGN = "trail:nightwire-tuner:design";
const LOOK = "trail:nightwire:look";
const START = "trail:nightwire-tuner:start";
const LAYOUTS = [
  ["mobile", { width: 375, height: 740 }],
  ["desktop", { width: 1440, height: 900 }],
];

export async function nightwireTunerChecks(browser, url, { check, withPage }) {
  const open = (viewport, fn) =>
    withPage(browser, { viewport, reducedMotion: "reduce" }, async (page) => {
      page.setDefaultTimeout(10_000);
      await page.goto(`${url}/prototypes/nightwire-tuner`);
      await page.getByRole("checkbox").first().waitFor();
      if (viewport.width < 1024) await page.getByRole("button", { name: "Controls", exact: true }).click();
      await fn(tools(page));
    });

  await Promise.all([
    ...LAYOUTS.map(([label, viewport]) =>
      open(viewport, async ({ page, press, el, css, type, heading, stored }) => {
        const name = `nightwire-tuner ${label}`;
        await el("button.delete").click();
        check(`${name}: pressing an element selects it`, (await heading()) === "Delete", await heading());

        const [save, remove] = [await css("button.save", "paddingLeft"), await css("button.delete", "paddingLeft")];
        await press("This one");
        await type("Sides, px", 34);
        check(`${name}: an override changes that element only`, (await css("button.delete", "paddingLeft")) === "34px" && (await css("button.save", "paddingLeft")) === save);
        await press("All buttons");
        await type("Sides, px", 12);
        check(`${name}: a shared change reaches the others and not the override`, (await css("button.save", "paddingLeft")) === "12px" && (await css("button.delete", "paddingLeft")) === "34px");
        check(`${name}: it says why the override doesn't move`, await page.getByText("This element has its own value.").filter({ visible: true }).isVisible());

        await press("Undo Sides");
        await press("Undo Sides");
        check(`${name}: Undo restores both`, (await css("button.save", "paddingLeft")) === save && (await css("button.delete", "paddingLeft")) === remove);
        await press("Redo Sides");
        await press("Redo Sides");
        await page.reload();
        await el("button.save").waitFor();
        check(`${name}: Redo brings them back, and they survive a reload`, (await css("button.save", "paddingLeft")) === "12px" && (await css("button.delete", "paddingLeft")) === "34px");
        await press("Original");
        check(`${name}: Original shows the kit without losing anything`, (await css("button.save", "paddingLeft")) === save && (await stored(DESIGN)) !== null);
        await press("Original");
        await press("Reset");
        check(`${name}: Reset restores the original and stores nothing`, (await css("button.delete", "paddingLeft")) === remove && (await stored(DESIGN)) === null && (await stored(LOOK)) === null);
      }),
    ),

    // A preset is where a design starts: its shapes aren't changes, and a reset goes back to them.
    ...LAYOUTS.map(([label, viewport]) =>
      open(viewport, async ({ page, press, el, css, heading, stored }) => {
        const name = `nightwire-tuner ${label}`;
        const resets = () => page.getByRole("button", { name: /^Reset \d+ changes?$/ }).filter({ visible: true });
        const reopen = async () => {
          await page.reload();
          await el("button.add").waitFor();
          if (label === "mobile") await press("Controls");
        };
        await press("Design system");
        await press("Ice");
        await press("Element");
        await el("button.add").click();
        const round = await css("button.add", "borderRadius");
        check(`${name}: a preset's own shape isn't counted as a change`, (await heading()) === "Add" && round === "999px" && (await resets().count()) === 0, round);
        await press("Rectangle");
        const square = await css("button.add", "borderRadius");
        await reopen();
        await press("Reset 1 change");
        const back = await css("button.add", "borderRadius");
        check(`${name}: "Reset 1 change" gives Add the preset's shape back, after a reload too`, square === "0px" && back === round && (await resets().count()) === 0, `${square}, then ${back}`);
        await press("Undo Reset Buttons");
        await press("Reset");
        check(`${name}: Reset goes back to Nightwire as shipped`, (await css("button.add", "borderRadius")) === "0px" && (await resets().count()) === 0 && (await stored(LOOK)) === null && (await stored(START)) === null);
        await press("Undo Reset");
        await press("Reset 1 change");
        check(`${name}: undoing that brings the preset back as the start`, (await css("button.add", "borderRadius")) === round);
        // As saved before a design knew where it started.
        await page.evaluate((key) => localStorage.removeItem(key), START);
        await reopen();
        await press("Rectangle");
        await press("Reset 1 change");
        check(`${name}: a preset saved by an earlier version is recognised`, (await css("button.add", "borderRadius")) === round);
        if (label === "desktop") return;
        for (const width of [375, 320]) {
          await page.setViewportSize({ width, height: 740 });
          const bar = await page.getByRole("button", { name: "Randomize", exact: true }).filter({ visible: true }).locator("..").evaluate((node) => ({
            fits: node.scrollWidth <= node.clientWidth,
            buttons: [...node.querySelectorAll("button")].map((button) => {
              const [box, words] = [button.getBoundingClientRect(), document.createRange()];
              words.selectNodeContents(button);
              return { text: button.innerText.trim(), whole: button.scrollWidth <= button.clientWidth && words.getBoundingClientRect().right <= innerWidth, size: Math.min(box.width, box.height) };
            }),
          }));
          check(`${name}: at ${width}px the bar's buttons show their words, whole and 44px`, bar.fits && bar.buttons.map(({ text }) => text).join() === "Controls,Reset,Randomize" && bar.buttons.every(({ whole, size }) => whole && size >= 44), JSON.stringify(bar));
        }
      }),
    ),

    // Left open over midnight in Kuwait, on a device set to another zone.
    withPage(browser, { viewport: LAYOUTS[1][1], reducedMotion: "reduce", timezoneId: "America/New_York" }, async (page) => {
      await page.clock.install({ time: new Date("2026-12-31T20:59:35Z") });
      await page.goto(`${url}/prototypes/nightwire-tuner`);
      await page.getByRole("checkbox").first().waitFor();
      const seen = () => page.locator("[data-workbench]").evaluate((preview) => [preview.querySelector("[data-day]").dataset.day, ...[...preview.querySelectorAll("[data-zone=tasks] li")].map((li) => /\d+ days? overdue|Today|Tomorrow/.exec(li.innerText)?.[0] ?? "")].join());
      await page.clock.pauseAt(new Date("2026-12-31T20:59:59Z"));
      const before = await seen();
      await page.clock.runFor(1100);
      await page.locator("[data-day='2027-01-01']").first().waitFor({ timeout: 5000 }).catch(() => {});
      const [day, ...labels] = (await seen()).split(",");
      check("nightwire-tuner: the preview's examples move on at midnight in Kuwait", before.startsWith("2026-12-31,") && day === "2027-01-01" && labels.join() === before.split(",").slice(1).join(), `${before} | ${day},${labels}`);
    }),

    open(LAYOUTS[1][1], async ({ page, press, el, css, select }) => {
      // Every selector finds its element, and what the panel shows as shipped is what the kit draws.
      const wrong = [];
      for (const { id, part, variant, selector } of ELEMENTS) {
        const count = await page.locator(selector).count();
        if (variant ? count < 1 : count !== 1) wrong.push(`${id} ×${count}`);
        const kind = variant ?? (await page.locator(selector).first().evaluate((node, all) => all.find((v) => node.matches(v.selector))?.id, VARIANTS[part]));
        if (VARIANTS[part].length && !kind) wrong.push(`${id} has no variant`);
        const base = { ...BASE[part], ...VARIANTS[part].find((v) => v.id === kind)?.base };
        const drawn = await page.locator(selector).first().evaluate((node, inner) => {
          const [box, text] = [getComputedStyle(node), getComputedStyle(inner ? node.querySelector(`:scope${inner}`) : node)];
          const side = (inner === " input" ? text : box).paddingLeft;
          return { fontSize: text.fontSize, weight: text.fontWeight, padX: side, lineWidth: box.getPropertyValue("--line-width") || "1px" };
        }, TEXT_IN[part]);
        for (const [prop, unit] of [["fontSize", "px"], ["weight", ""], ["padX", "px"], ["lineWidth", "px"]]) {
          if (base[prop] !== undefined && drawn[prop] !== `${base[prop]}${unit}`) wrong.push(`${id} ${prop} ${drawn[prop]}, not ${base[prop]}`);
        }
      }
      check("nightwire-tuner: every element is found, and shipped values match the kit", wrong.length === 0, wrong.join("; "));

      const checked = () => page.getByRole("checkbox").first().getAttribute("aria-checked");
      await page.getByRole("checkbox").first().click();
      check("nightwire-tuner: Select picks a checkbox without ticking it", (await checked()) === "false" && (await page.getByRole("button", { name: "All checkboxes", exact: true }).isVisible()));
      await press("Try");
      await page.getByRole("checkbox").first().click();
      check("nightwire-tuner: Try works the component", (await checked()) === "true");
      await press("Select");
      await select("button.disabled");
      check("nightwire-tuner: a disabled button can be selected", await page.getByRole("heading", { name: "Disabled", exact: true }).isVisible());
      await el("button.show").focus();
      await page.keyboard.press("Enter");
      check("nightwire-tuner: Enter selects from the keyboard", await page.getByRole("heading", { name: "Show all", exact: true }).isVisible());

      await select("button.save");
      const look = await css("button.delete", "color");
      await page.getByRole("button", { name: /^Fill/ }).click();
      await press("Medium priority", page.getByRole("group", { name: "Fill colour", exact: true }));
      // The kit fades fills for 200ms; read during that, two equal buttons differ.
      const fill = (id) => el(id).evaluate(async (node) => {
        await Promise.allSettled(node.getAnimations({ subtree: true }).map((animation) => animation.finished));
        return getComputedStyle(node, "::after").backgroundColor;
      });
      check("nightwire-tuner: a colour for all buttons stays with their variant", (await fill("button.save")) === (await fill("button.add")) && (await fill("button.save")) !== (await fill("button.delete")) && (await css("button.delete", "color")) === look);
      await press("Reset fill");
      await press("This one");
      await press("Hexagon");
      check("nightwire-tuner: one element can have its own shape", (await el("button.save").evaluate((node) => getComputedStyle(node, "::before").clipPath)).startsWith("polygon") && (await el("button.add").evaluate((node) => getComputedStyle(node, "::before").clipPath)) === "none");
      await press("Share with all");
      check("nightwire-tuner: an override can be shared with all", (await el("button.add").evaluate((node) => getComputedStyle(node, "::before").clipPath)).startsWith("polygon"));
    }),

    ...[["button.add", "field.add", "chip.infra"], ["row.keys", "option.high", "check.vpn"]].map((ids) => open(LAYOUTS[1][1], async ({ page, press, el, type, select }) => {
      // Each property changes what is drawn, on a component of each kind that has it.
      const drawn = (id) => el(id).evaluate((node) => {
        const all = [node, ...node.querySelectorAll("*")].flatMap((n) => [null, "::before", "::after"].map((p) => getComputedStyle(n, p)));
        return JSON.stringify(all.map((s) => [s.width, s.height, s.padding, s.gap, s.minWidth, s.font, s.letterSpacing, s.textTransform, s.color, s.backgroundColor, s.clipPath, s.borderRadius, s.filter, s.inset]));
      });
      const dead = [];
      let tried = 0;
      for (const id of ids) {
        await select(id);
        await press("This one");
        for (const input of await page.getByRole("spinbutton").filter({ visible: true }).all()) {
          const before = await drawn(id);
          const [label, value, max] = await input.evaluate((n) => [n.ariaLabel, Number(n.value), Number(n.max)]);
          await type(label, value === max ? value - 2 : max);
          tried++;
          if ((await drawn(id)) === before) dead.push(`${id} ${label}`);
        }
        for (const label of ["Capitals", "JetBrains", "Round"]) {
          const button = page.getByRole("button", { name: label, exact: true }).filter({ visible: true });
          if (!(await button.count())) continue;
          const before = await drawn(id);
          await button.click();
          tried++;
          if ((await drawn(id)) === before) dead.push(`${id} ${label}`);
        }
        for (const label of ["Fill", "Text", "Tick", "Line"]) {
          const toggle = page.locator("aside button[aria-expanded]").filter({ hasText: new RegExp(`^${label}`) });
          if (!(await toggle.count())) continue;
          // It stays open from one element to the next.
          if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
          const before = await drawn(id);
          await press("Overdue", page.locator("aside").getByRole("group", { name: `${label} colour`, exact: true }));
          tried++;
          if ((await drawn(id)) === before) dead.push(`${id} ${label}`);
        }
      }
      check(`nightwire-tuner: every property of ${ids.join(", ")} changes what is drawn (${tried} tried)`, tried > 25 && dead.length === 0, dead.join("; "));
    })),

    open(LAYOUTS[1][1], async ({ page, press, el, css, type, select }) => {
      await select("button.save");
      const plain = await css("button.save", "minWidth");
      await type("Min width, px", 200);
      await press("Design system");
      await page.getByLabel("Name for this look").filter({ visible: true }).fill("Wide");
      await press("Save", page.getByRole("complementary"));
      await press("Ice");
      check("nightwire-tuner: a preset replaces the whole design", (await css("button.save", "minWidth")) === plain);
      await press("Wide");
      check("nightwire-tuner: a saved look brings it back", (await css("button.save", "minWidth")) === "200px");
      await page.reload();
      await el("button.save").waitFor();
      await press("Design system");
      check("nightwire-tuner: saved looks survive a reload", (await page.getByRole("button", { name: "Wide", exact: true }).getAttribute("aria-pressed")) === "true");
      check("nightwire-tuner: the exported CSS has the shared style", (await page.locator("pre").filter({ visible: true }).last().textContent()).includes("min-width: 200px"));
      await page.keyboard.press("Tab");
      await press("Reset");
      await page.keyboard.press("Control+z");
      check("nightwire-tuner: Ctrl+Z undoes", (await css("button.save", "minWidth")) === "200px");
    }),
  ]);
}

function tools(page) {
  const el = (id) => page.locator(ELEMENTS.find((element) => element.id === id).selector).first();
  return {
    page,
    el,
    press: (name, within = page) => within.getByRole("button", { name, exact: true }).filter({ visible: true }).click(),
    css: (id, prop) => el(id).evaluate((node, p) => getComputedStyle(node)[p], prop),
    type: async (label, value) => {
      const input = page.getByLabel(label, { exact: true }).filter({ visible: true });
      await input.fill(String(value));
      await input.press("Enter");
    },
    select: async (id) => {
      await el(id).scrollIntoViewIfNeeded();
      const box = await el(id).boundingBox();
      // Near the edge, clear of the controls inside a row.
      await page.mouse.click(box.x + box.width / 2, box.y + box.height - 4);
    },
    heading: () => page.locator("h2").filter({ visible: true }).first().textContent(),
    stored: (key) => page.evaluate((k) => localStorage.getItem(k), key),
  };
}
