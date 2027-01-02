// The sign-in page's design and behaviour (January 2027 redesign). Called by
// check-ui.mjs in the "sign-in" group, after the older checks there.
//
// The page is a presentation of the same form as before: these checks also
// hold the things the redesign must not have changed: where a signed-out
// visitor is sent, what a wrong password says, where a right one leads, and
// that an address outside Trail is never followed.

const SIZES = [
  ["320px", { width: 320, height: 568 }],
  ["375px", { width: 375, height: 740 }],
  ["768px", { width: 768, height: 1024 }],
  ["1280px", { width: 1280, height: 800 }],
];
const PRIVATE_PLACES = ["/", "/prototypes/stockroom", "/how-it-works/motion-tuner", "/review/nightwire", "/projects/loop", "/thumbnails/stockroom-dark.webp"];
const PROJECT_NAMES = ["Loop", "LaunchPad", "EcoDrop", "Pebble", "Veridian"];

const field = (page) => page.getByLabel("Password", { exact: true });
const toggle = (page) => page.getByRole("button", { name: "Show password", exact: true });
const submit = (page) => page.locator("button[type=submit]");
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom, right: r.right }; });
const focusedId = (page) => page.evaluate(() => { const el = document.activeElement; return el?.id || el?.getAttribute("aria-label") || el?.getAttribute("type") || el?.tagName; });
/** The visible outline of whatever has focus, once any colour transition has ended. */
const outline = (page) =>
  page.evaluate(async () => {
    const el = document.activeElement;
    await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})));
    const s = getComputedStyle(el);
    return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2;
  });

/**
 * @param {{ check: Function, withPage: Function, titles: string[], slugs: string[], password: string }} tools
 *   `password` is the throwaway one this run's server was started with.
 */
export async function signInDesignChecks(browser, url, { check, withPage, titles, slugs, password }) {
  // Layout at every width, in both themes.
  for (const [name, viewport] of SIZES) {
    for (const theme of ["dark", "light"]) {
      await withPage(browser, { viewport, hasTouch: viewport.width < 1024, signedOut: true, reducedMotion: "reduce", colorScheme: theme }, async (page, errors) => {
        if (theme === "light") await page.addInitScript(() => localStorage.setItem("theme", "light"));
        await page.goto(`${url}/login`, { waitUntil: "networkidle" });
        const say = (text) => `sign-in ${name} ${theme}: ${text}`;
        const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
        check(say("the theme is the one chosen"), isDark === (theme === "dark"));
        check(say("no horizontal overflow"), await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        check(say("one heading, \"Sign in\", and one labelled password field"), (await page.locator("h1").allInnerTexts()).join() === "Sign in" && (await field(page).count()) === 1);
        check(say("the field has focus when the page opens"), (await focusedId(page)) === "password");

        const art = await box(page.locator("[data-sign-in-art]"));
        const input = await box(field(page));
        const button = await box(submit(page));
        const eye = await box(toggle(page));
        check(say("the whole form is on the first screen, without scrolling"), button.bottom <= viewport.height && input.y >= 0, JSON.stringify({ button: Math.round(button.bottom), height: viewport.height }));
        if (viewport.width >= 1024) {
          check(say("two columns: the artwork fills one side, the form the other"), art.w >= viewport.width * 0.4 && art.h >= viewport.height - 1 && input.x >= art.right, JSON.stringify(art));
        } else {
          check(say("one column: a short band of artwork, then the form"), art.w >= viewport.width - 1 && art.h <= (viewport.width >= 768 ? 224 : 160) && art.h < viewport.height / 4 && art.bottom <= input.y, JSON.stringify(art));
        }
        check(say("the field, the show-password button and Sign in are at least 44px"), [input, button, eye].every((b) => b.w >= 44 && b.h >= 44), JSON.stringify([input, button, eye].map((b) => `${Math.round(b.w)}x${Math.round(b.h)}`)));
        check(say("the show-password button sits inside the field"), eye.x >= input.x && eye.right <= input.right && eye.y >= input.y && eye.bottom <= input.bottom);
        check(say("the artwork is decoration: hidden from screen readers, and one wordmark is shown"), (await page.locator("[data-sign-in-art]").getAttribute("aria-hidden")) === "true" && (await page.getByText("Trail", { exact: true }).filter({ visible: true }).count()) === 1);
        check(say("no page or console error"), errors.length === 0, errors.join(" | "));
      });
    }
  }

  // The keyboard, start to finish, and what the buttons do.
  await withPage(browser, { viewport: SIZES[3][1], signedOut: true, reducedMotion: "reduce" }, async (page, errors) => {
    await page.goto(`${url}/login`, { waitUntil: "networkidle" });
    await page.keyboard.type("typed-by-keyboard");
    const order = ["password"];
    for (let n = 0; n < 2; n++) {
      await page.keyboard.press("Tab");
      order.push(await focusedId(page));
      check(`sign-in keyboard: focus on "${order.at(-1)}" has a visible outline`, await outline(page));
    }
    check("sign-in keyboard: Tab goes from the field to Show password, then Sign in", order.join(" > ") === "password > Show password > submit", order.join(" > "));

    await toggle(page).focus();
    await page.keyboard.press("Space");
    const shown = { type: await field(page).getAttribute("type"), pressed: await toggle(page).getAttribute("aria-pressed"), value: await field(page).inputValue(), focus: await focusedId(page) };
    check("sign-in keyboard: Space on Show password shows what was typed, says it is pressed and keeps focus", shown.type === "text" && shown.pressed === "true" && shown.value === "typed-by-keyboard" && shown.focus === "Show password", JSON.stringify(shown));
    await page.keyboard.press("Space");
    check("sign-in keyboard: pressing it again hides the password", (await field(page).getAttribute("type")) === "password" && (await toggle(page).getAttribute("aria-pressed")) === "false");
    check("sign-in keyboard: the field asks the browser for the saved password, and for no corrections", (await field(page).getAttribute("autocomplete")) === "current-password" && (await field(page).getAttribute("spellcheck")) === "false" && (await field(page).getAttribute("name")) === "password");

    // While an answer is on its way: one attempt, and the button says so. The
    // send itself is stopped here, after the page has handled the press.
    await page.evaluate(() => {
      window.__submits = [];
      window.__sent = [];
      window.addEventListener("submit", (event) => {
        window.__submits.push(event.defaultPrevented);
        // What the browser would send, read at the moment it would send it.
        if (!event.defaultPrevented) window.__sent.push({ type: document.querySelector("#password").type, password: new FormData(event.target).get("password") });
        event.preventDefault();
      });
    });

    // Caps Lock: said in a status that is always there, so nothing below it moves.
    const caps = page.locator("#login-caps");
    const before = { button: (await box(submit(page))).y, role: await caps.getAttribute("role"), text: await caps.innerText(), height: (await box(caps)).h };
    const press = (on) => field(page).evaluate((el, on) => el.dispatchEvent(new KeyboardEvent("keydown", { key: "A", bubbles: true, modifierCapsLock: on })), on);
    await press(true);
    await page.waitForFunction(() => document.querySelector("#login-caps").textContent.trim() !== "");
    const on = { button: (await box(submit(page))).y, text: (await caps.innerText()).trim() };
    await press(false);
    await page.waitForFunction(() => document.querySelector("#login-caps").textContent.trim() === "");
    check("sign-in: Caps Lock is said in a status, and goes when it is off", before.role === "status" && before.text.trim() === "" && on.text === "Caps Lock is on.", JSON.stringify({ before, on }));
    check("sign-in: the Caps Lock note has its line kept, so Sign in does not move", before.height >= 18 && on.button === before.button && (await box(submit(page))).y === before.button, JSON.stringify({ before, on }));

    // Shown when Enter is pressed: it is sent as a password field, with what was typed.
    await toggle(page).click();
    check("sign-in: before sending, Show password has the field as text", (await field(page).getAttribute("type")) === "text");
    await field(page).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("button[type=submit]").textContent.trim() === "Signing in…");
    const waiting = { disabled: await submit(page).getAttribute("aria-disabled"), readOnly: await field(page).evaluate((el) => el.readOnly) };
    await page.keyboard.press("Enter");
    await submit(page).click({ force: true });
    const submits = await page.evaluate(() => window.__submits);
    const sent = await page.evaluate(() => window.__sent);
    const afterwards = { type: await field(page).getAttribute("type"), pressed: await toggle(page).getAttribute("aria-pressed"), value: await field(page).inputValue() };
    check("sign-in: sent while shown, the password goes as a password field, whole, and Show password is off again", sent.length === 1 && sent[0].type === "password" && sent[0].password === "typed-by-keyboard" && afterwards.type === "password" && afterwards.pressed === "false" && afterwards.value === "typed-by-keyboard", JSON.stringify({ sent: sent.map((s) => s.type), afterwards: { ...afterwards, value: afterwards.value.length } }));
    check("sign-in: while signing in, the button says so and a second Enter or press sends nothing", waiting.disabled === "true" && waiting.readOnly && submits.length >= 2 && submits[0] === false && submits.slice(1).every(Boolean), JSON.stringify({ waiting, submits }));
    check("sign-in keyboard: no page or console error", errors.length === 0, errors.join(" | "));
  });

  // Messages: each code the server can send has its words; anything else has none.
  await withPage(browser, { viewport: SIZES[1][1], hasTouch: true, signedOut: true, reducedMotion: "reduce" }, async (page) => {
    const seen = {};
    for (const code of ["invalid", "rate", "busy", "made-up", "<script>"]) {
      await page.goto(`${url}/login?error=${encodeURIComponent(code)}`, { waitUntil: "networkidle" });
      const alert = page.locator("#login-error[role=alert]");
      seen[code] = (await alert.count()) === 1 ? await alert.innerText() : null;
      if (code === "invalid") {
        const state = { invalid: await field(page).getAttribute("aria-invalid"), described: await field(page).getAttribute("aria-describedby"), focus: await focusedId(page) };
        check("sign-in error: the field is marked invalid, described by the message, and has focus", state.invalid === "true" && state.described === "login-error" && state.focus === "password", JSON.stringify(state));
        check("sign-in error: the message is on the first screen at 375px", (await box(alert)).bottom <= SIZES[1][1].height && (await box(submit(page))).bottom <= SIZES[1][1].height);
      }
    }
    check("sign-in error: wrong password, too many attempts and too many sign-ins each say what to do", /isn't right/.test(seen.invalid ?? "") && /Too many attempts/.test(seen.rate ?? "") && /Too many sign-ins/.test(seen.busy ?? ""), JSON.stringify(seen));
    check("sign-in error: an unknown code shows no message and none of its own text", seen["made-up"] === null && seen["<script>"] === null && !(await page.content()).includes("<script>\""));
  });

  // The trail draws once; with reduced motion nothing moves.
  for (const reducedMotion of ["no-preference", "reduce"]) {
    await withPage(browser, { viewport: SIZES[3][1], signedOut: true, reducedMotion }, async (page) => {
      await page.goto(`${url}/login`, { waitUntil: "domcontentloaded" });
      const moving = await page.evaluate(() => document.querySelector("[data-sign-in-art]").getAnimations({ subtree: true }).length);
      check(reducedMotion === "reduce" ? "sign-in: with reduced motion the artwork does not animate" : "sign-in: the trail draws itself in when the page opens", reducedMotion === "reduce" ? moving === 0 : moving > 0, String(moving));
      await page.waitForFunction(() => document.querySelector("[data-sign-in-art]").getAnimations({ subtree: true }).every((a) => a.playState === "finished"));
      const rest = await page.evaluate(() => [...document.querySelectorAll("[data-sign-in-art] .fill-signal > *")].map((el) => getComputedStyle(el).opacity));
      check(`sign-in: at rest the three stops and the blaze are all shown (${reducedMotion})`, rest.length === 4 && rest.every((o) => Number(o) > 0.4), rest.join());
    });
  }

  // Signed out: every private place leads here, and the page shows nothing of what is behind it.
  await withPage(browser, { viewport: SIZES[3][1], signedOut: true }, async (page) => {
    const places = [];
    for (const place of PRIVATE_PLACES) {
      const response = await page.request.get(`${url}${place}`, { maxRedirects: 0 });
      places.push(`${place} ${response.status()} ${response.headers().location ?? ""}`);
    }
    check(
      "sign-in: signed out, pages are sent to sign-in with the way back, and a thumbnail is refused",
      places.slice(0, 5).every((p, n) => p.endsWith(n === 0 ? " 307 /login" : ` 307 /login?next=${encodeURIComponent(PRIVATE_PLACES[n])}`)) && /^\S+ (401|404) $/.test(places[5]),
      places.join(" | "),
    );
    await page.goto(`${url}/login?next=${encodeURIComponent("/review/nightwire")}`, { waitUntil: "networkidle" });
    const html = await page.content();
    const leaked = [...titles, ...PROJECT_NAMES, "№", "data-entry-number", "data-cover"].filter((word) => html.includes(word));
    check("sign-in: the page names no prototype or project, and shows no entry number or cover", leaked.length === 0, leaked.join(", "));
  });

  // Addresses outside Trail are never followed.
  await withPage(browser, { viewport: SIZES[3][1], signedOut: true }, async (page) => {
    const kept = {};
    for (const next of ["https://example.com/", "//example.com", "/\\example.com", "javascript:alert(1)", "/review/nightwire"]) {
      await page.goto(`${url}/login?next=${encodeURIComponent(next)}`, { waitUntil: "networkidle" });
      kept[next] = await page.locator("input[name=next]").inputValue();
    }
    check("sign-in: only a path inside Trail is kept as the way back", Object.entries(kept).every(([next, value]) => value === (next === "/review/nightwire" ? next : "/")), JSON.stringify(kept));
  });

  // The real thing: a wrong password, then the right one, then back where the visitor was going.
  const target = slugs.includes("motion-tuner") ? "/how-it-works/motion-tuner" : "/";
  await withPage(browser, { viewport: SIZES[1][1], hasTouch: true, signedOut: true, reducedMotion: "reduce" }, async (page, errors) => {
    await page.goto(`${url}${target}`, { waitUntil: "networkidle" });
    const arrived = new URL(page.url());
    check("sign-in: a signed-out visit to a private page arrives at sign-in", arrived.pathname === "/login" && (target === "/" || arrived.searchParams.get("next") === target), page.url());
    await field(page).fill("not-the-password");
    await page.keyboard.press("Enter");
    await page.waitForURL(/error=invalid/);
    const after = new URL(page.url());
    const cookies = await page.context().cookies();
    check("sign-in: a wrong password keeps the way back, sets no session and keeps nothing typed", (target === "/" || after.searchParams.get("next") === target) && !cookies.some((c) => c.name.includes("session")) && (await field(page).inputValue()) === "", JSON.stringify({ url: page.url(), cookies: cookies.map((c) => c.name) }));

    await field(page).fill(password);
    await Promise.all([page.waitForURL((at) => at.pathname === target), submit(page).click()]);
    await page.waitForLoadState("networkidle");
    const session = (await page.context().cookies()).filter((c) => c.httpOnly);
    check("sign-in: the right password leads back to the page first asked for", new URL(page.url()).pathname === target && !page.url().includes("error"), page.url());
    check("sign-in: the session is one cookie that scripts cannot read, for this site only", session.length === 1 && session[0].sameSite === "Lax" && session[0].path === "/" && !(await page.evaluate(() => document.cookie)).includes(session[0].name), JSON.stringify(session.map((c) => ({ name: c.name, sameSite: c.sameSite }))));
    check("sign-in: the password is in no address, and nowhere in the browser's storage", !page.url().includes(password) && !(await page.evaluate((secret) => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]).includes(secret), password)));
    await page.goto(`${url}/login`, { waitUntil: "networkidle" });
    check("sign-in: signed in, the sign-in page leads to the gallery", new URL(page.url()).pathname === "/", page.url());
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL("**/login**");
    const gone = await page.request.get(`${url}/`, { maxRedirects: 0 });
    check("sign-in: after signing out, the gallery needs the password again", gone.status() === 307 && (await field(page).count()) === 1, String(gone.status()));
    check("sign-in: no page or console error while signing in and out", errors.length === 0, errors.join(" | "));
  });
}
