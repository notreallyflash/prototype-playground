// The header's theme menu: what it says, what it does and what it remembers. Called by check-ui.mjs.

const NAMES = ["Light", "Dark", "Match device"];

const trigger = (page) => page.getByRole("button", { name: /^Theme/ });

/** Opens the theme menu, chooses, and waits for it to close. */
export async function chooseTheme(page, name) {
  await trigger(page).click();
  await page.getByRole("menuitemradio", { name, exact: true }).click();
  await page.getByRole("menu").waitFor({ state: "detached" });
}

/** @param {{ check: Function, withPage: Function }} tools */
export async function themeChecks(browser, url, { check, withPage }) {
  const isDark = (page) => page.evaluate(() => document.documentElement.classList.contains("dark"));
  const shown = (page) => trigger(page).getAttribute("aria-label");
  const stored = (page) => page.evaluate(() => localStorage.getItem("theme"));

  await withPage(browser, { viewport: { width: 1280, height: 800 }, colorScheme: "light" }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    check("theme: Dark by default, and the button says so", (await isDark(page)) && (await trigger(page).innerText()).trim() === "Dark" && (await shown(page)) === "Theme: Dark", await shown(page));
    const gaps = {};
    for (const name of [...NAMES, "Dark"]) {
      await chooseTheme(page, name);
      gaps[name] = await trigger(page).evaluate((b) => Math.round([...b.querySelectorAll("svg")].at(-1).getBoundingClientRect().left - b.querySelector("span").getBoundingClientRect().right));
    }
    check("theme: the arrow stays beside the word, whichever it is", Object.values(gaps).every((gap) => gap >= 6 && gap <= 12), JSON.stringify(gaps));
    await trigger(page).click();
    await page.getByRole("menuitemradio").first().waitFor();
    const items = await page.getByRole("menuitemradio").evaluateAll((all) => all.map((i) => ({ name: i.textContent.trim(), checked: i.getAttribute("aria-checked"), height: Math.round(i.getBoundingClientRect().height) })));
    check("theme: the menu names Light, Dark and Match device, each 44px tall", items.map((i) => i.name).join() === NAMES.join() && items.every((i) => i.height >= 44), JSON.stringify(items));
    check("theme: only the choice in use is checked", items.filter((i) => i.checked === "true").map((i) => i.name).join() === "Dark", JSON.stringify(items));
    await page.keyboard.press("Escape");
    await page.getByRole("menu").waitFor({ state: "detached" });
    check("theme: Escape closes the menu, changes nothing and returns focus to the button", (await isDark(page)) && (await trigger(page).evaluate((b) => b === document.activeElement)));

    await chooseTheme(page, "Light");
    check("theme: Light applies", !(await isDark(page)) && (await shown(page)) === "Theme: Light", await shown(page));
    await page.reload({ waitUntil: "networkidle" });
    check("theme: Light persists", !(await isDark(page)) && (await shown(page)) === "Theme: Light", await shown(page));

    // By keyboard alone: open, down to the last option, choose.
    await trigger(page).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("menu").waitFor();
    await page.keyboard.press("End");
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === "Match device");
    await page.keyboard.press("Enter");
    await page.getByRole("menu").waitFor({ state: "detached" });
    check("theme: Match device can be chosen by keyboard, and is stored as before", (await stored(page)) === "system" && (await shown(page)) === "Theme: Match device", `${await stored(page)}, ${await shown(page)}`);
    check("theme: Match device follows a light device", !(await isDark(page)));
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForTimeout(100);
    check("theme: Match device follows a dark device", await isDark(page));
    await page.reload({ waitUntil: "networkidle" });
    check("theme: Match device persists", (await isDark(page)) && (await shown(page)) === "Theme: Match device", await shown(page));
  });

  await withPage(browser, { viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true }, async (page) => {
    await page.goto(url, { waitUntil: "networkidle" });
    const button = await trigger(page).boundingBox();
    await trigger(page).tap();
    const menu = await page.getByRole("menu").boundingBox();
    check("theme: on a phone the button is 44px and the menu fits the screen", button.width >= 44 && button.height >= 44 && menu.x >= 0 && menu.x + menu.width <= 375, JSON.stringify({ button, menu }));
  });
}
