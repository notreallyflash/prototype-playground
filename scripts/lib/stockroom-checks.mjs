// Stockroom's checks for check:ui (P-05 §9): the API wired up behind the gate,
// workflows W1–W9 in the browser at 375 and 1280 in both themes, the states
// (loading, empty, error, signed out, saving) forced with page.route(), and
// the status display (word and shape, red only for Out, never the signal).
//
// They share the server with the other checks, so they start and end by
// resetting the demo data.
import { stockroomReliabilityChecks } from "./stockroom-reliability-checks.mjs";
import { installHelpers, TOKENS } from "./identity-checks.mjs";
import { typeThroughTransitions } from "./view-transition-checks.mjs";

const API = "/api/stockroom";
const LAYOUTS = [
  ["mobile", { width: 375, height: 740 }],
  ["desktop", { width: 1280, height: 800 }],
];
const THEMES = ["dark", "light"];

/** fetch from Node, as a client of the API: signed in unless told otherwise, Origin as given. */
function client(url, session) {
  return async (path, { method = "GET", body, raw, origin = url, signedOut = false, type = "application/json" } = {}) => {
    const headers = { accept: "application/json" };
    if (!signedOut) headers.cookie = `${session.name}=${session.value}`;
    if (origin) headers.origin = origin;
    if (method !== "GET") headers["content-type"] = type;
    const res = await fetch(`${url}${path}`, { method, headers, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)), redirect: "manual" });
    const json = await res.json().catch(() => null);
    return { status: res.status, cache: res.headers.get("cache-control") ?? "", json };
  };
}

const noStore = (r) => /private/.test(r.cache) && /no-store/.test(r.cache);

/** Resets as the page does: naming the data it means. */
const resetAll = async (call) => call(`${API}/reset`, { method: "POST", body: { dataSetId: (await call(`${API}/products`)).json?.data?.dataSetId } });

async function apiChecks(url, session, check) {
  const call = client(url, session);
  const port = new URL(url).port;
  const write = { method: "POST", body: { name: "Check category" } };

  const start = await resetAll(call);
  check("stockroom api: reset before the checks", start.status === 200);
  const dataSetId = start.json?.data?.dataSetId;

  const signedOut = await call(`${API}/products`, { signedOut: true });
  check("stockroom api: signed out, GET products is 401", signedOut.status === 401, String(signedOut.status));
  check("stockroom api: signed out, a write is 401", (await call(`${API}/categories`, { ...write, signedOut: true })).status === 401);
  for (const [label, origin] of [
    ["no Origin", null],
    ["another address (localhost)", `http://localhost:${port}`],
    ["a sibling subdomain", `http://stock.127.0.0.1:${port}`],
    ["another scheme", `https://127.0.0.1:${port}`],
  ]) {
    const r = await call(`${API}/categories`, { ...write, origin });
    check(`stockroom api: a write from ${label} is 403`, r.status === 403, `${r.status} ${JSON.stringify(r.json)}`);
  }
  const wrongType = await call(`${API}/categories`, { ...write, type: "text/plain" });
  check("stockroom api: a non-JSON write is 415", wrongType.status === 415, String(wrongType.status));
  const big = await call(`${API}/categories`, { method: "POST", raw: JSON.stringify({ name: "x".repeat(17 * 1024) }) });
  check("stockroom api: a body over 16 KB is 413", big.status === 413, String(big.status));
  const badJson = await call(`${API}/categories`, { method: "POST", raw: "{name:" });
  check("stockroom api: invalid JSON is 400", badJson.status === 400, String(badJson.status));
  const missing = await call(`${API}/products/p_nope`);
  check("stockroom api: an unknown product is 404", missing.status === 404 && missing.json?.error?.code === "not_found", String(missing.status));

  // The whole flow, as a client would make it.
  const list = await call(`${API}/products`);
  check("stockroom api: list is private, no-store", list.status === 200 && noStore(list), list.cache);
  const seeded = list.json?.data?.products ?? [];
  const tally = (s) => seeded.filter((p) => p.status === s).length;
  check("stockroom api: the seed has 60 products, 7 low and 3 out", seeded.length === 60 && tally("low") === 7 && tally("out") === 3 && list.json.data.overview?.attention === 10, `${seeded.length} ${tally("low")} ${tally("out")}`);
  const categoryId = list.json?.data?.categories?.[0]?.id;
  const created = await call(`${API}/products`, { method: "POST", body: { dataSetId, requestId: "chk-product-0001", sku: "CHK-001", name: "Check product", categoryId, unit: "each", unitCost: 250, reorderPoint: 4, openingLevel: 10 } });
  check("stockroom api: create a product is 201", created.status === 201 && created.json?.data?.level === 10, `${created.status} ${JSON.stringify(created.json)}`);
  const id = created.json?.data?.id;
  const dup = await call(`${API}/products`, { method: "POST", body: { dataSetId, requestId: "chk-product-0002", sku: "chk-001", name: "Again", categoryId, unit: "each", unitCost: 1, reorderPoint: 0 } });
  check("stockroom api: a duplicate SKU is 409 on the field", dup.status === 409 && !!dup.json?.error?.fields?.sku, String(dup.status));
  const receipt = { dataSetId, requestId: "chk-request-0001", type: "received", reason: "delivery", quantity: 5 };
  const first = await call(`${API}/products/${id}/movements`, { method: "POST", body: receipt });
  const again = await call(`${API}/products/${id}/movements`, { method: "POST", body: receipt });
  check("stockroom api: record a delivery is 201", first.status === 201 && first.json?.data?.product?.level === 15, String(first.status));
  check("stockroom api: the same request again is recorded once", again.status === 200 && again.json?.data?.replayed === true && again.json.data.product.level === 15, `${again.status} ${JSON.stringify(again.json?.data?.product?.level)}`);
  const over = await call(`${API}/products/${id}/movements`, { method: "POST", body: { dataSetId, requestId: "chk-request-0002", type: "shipped", reason: "order", quantity: 16 } });
  check("stockroom api: shipping more than is on hand is 409", over.status === 409 && over.json?.error?.code === "insufficient_stock" && over.json.error.level === 15, JSON.stringify(over.json));
  const stale = await call(`${API}/products/${id}/movements`, { method: "POST", body: { dataSetId, requestId: "chk-request-0003", type: "adjusted", reason: "stocktake", countedLevel: 12, version: created.json?.data?.version } });
  check("stockroom api: a count from an old version is 409 with the current product", stale.status === 409 && stale.json?.error?.code === "version_conflict" && stale.json.error.current?.level === 15, JSON.stringify(stale.json));
  const detail = await call(`${API}/products/${id}`);
  const counted = await call(`${API}/products/${id}/movements`, { method: "POST", body: { dataSetId, requestId: "chk-request-0004", type: "adjusted", reason: "stocktake", countedLevel: 12, version: detail.json?.data?.product?.version } });
  check("stockroom api: a current count records the difference", counted.status === 201 && counted.json?.data?.movement?.quantity === -3 && counted.json.data.product.level === 12, JSON.stringify(counted.json?.data?.movement));
  const history = await call(`${API}/products/${id}`);
  const kinds = history.json?.data?.movements?.map((m) => m.reason);
  check("stockroom api: history is newest first", JSON.stringify(kinds) === JSON.stringify(["stocktake", "delivery", "delivery"]), JSON.stringify(kinds));
  check("stockroom api: a write response is no-store", noStore(counted), counted.cache);
  const reset = await resetAll(call);
  const after = await call(`${API}/products`);
  const unnamed = await call(`${API}/reset`, { method: "POST", body: {} });
  check("stockroom api: a reset that doesn't name its data is refused", unnamed.status === 400, String(unnamed.status));
  check("stockroom api: reset restores the seed", reset.status === 200 && after.json?.data?.products?.length === 60, String(after.json?.data?.products?.length));

  const old = await call(`${API}/products/p_001/movements`, { method: "POST", body: { ...receipt, requestId: "chk-request-0005" } });
  check("stockroom api: a write for the data before a reset is 409", old.status === 409 && old.json?.error?.code === "data_reset", JSON.stringify(old.json));

  const pub = await fetch(`${url}/p/stockroom`, { headers: { cookie: `${session.name}=${session.value}` }, redirect: "manual" });
  check("stockroom: /p/stockroom is 404 (private)", pub.status === 404, String(pub.status));
}

/** Status marks in the list: each has a word and a shape; only Out is red, and none is the signal colour. */
async function statusChecks(page, theme, label, check) {
  await page.evaluate(installHelpers);
  const marks = await page.evaluate((signal) => {
    const fn = window.__fn;
    const sig = fn.rgba(signal).slice(0, 3).join();
    return [...document.querySelectorAll("main [data-status]")]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => ({
        status: el.dataset.status,
        word: el.textContent.trim(),
        shape: !!el.querySelector("svg circle"),
        color: fn.rgba(getComputedStyle(el).color).slice(0, 3).join(),
        signal: fn.rgba(getComputedStyle(el).color).slice(0, 3).join() === sig,
        contrast: fn.textContrast(el),
      }));
  }, TOKENS[theme].signal);
  const words = { "in-stock": "In stock", low: "Low", out: "Out" };
  const seen = new Set(marks.map((m) => m.status));
  check(`stockroom ${label}: all three statuses are shown`, seen.size === 3, [...seen].join());
  check(`stockroom ${label}: every status has its word and a shape`, marks.every((m) => m.word === words[m.status] && m.shape), JSON.stringify(marks.find((m) => m.word !== words[m.status] || !m.shape)));
  check(`stockroom ${label}: no status uses the signal colour`, marks.every((m) => !m.signal));
  const out = marks.filter((m) => m.status === "out");
  const others = new Set(marks.filter((m) => m.status !== "out").map((m) => m.color));
  check(`stockroom ${label}: only Out is red`, out.length > 0 && out.every((m) => !others.has(m.color)));
  const worst = Math.min(...out.map((m) => m.contrast));
  check(`stockroom ${label}: Out text reaches 4.5:1`, worst >= 4.5, worst.toFixed(2));
}

const toast = (page, text) => page.locator("[data-toast]", { hasText: text }).waitFor({ timeout: 5000 }).then(() => true, () => false);
const countText = (page) => page.locator("main p[aria-live]").first().innerText();
const params = (page) => new URL(page.url()).searchParams;

/**
 * W6, adding a category: the toast follows the POST, but the Category filter
 * changes only when the list is fetched again (onChanged → stock.reload →
 * GET /products). Waits for that reload, the first GET after the POST, and
 * then for the option it renders. Exported so the step can be run alone.
 */
export async function addCategoryChecks(page, label, check, name = "Garden") {
  const sheet = page.getByRole("dialog");
  const isList = (r, method) => r.request().method() === method && new URL(r.url()).pathname === `${API}/${method === "POST" ? "categories" : "products"}`;
  let posted = false;
  const created = page.waitForResponse((r) => isList(r, "POST") && (posted = true), { timeout: 10000 }).then(() => true, () => false);
  const reloaded = page.waitForResponse((r) => posted && isList(r, "GET"), { timeout: 10000 }).then((r) => r.ok(), () => false);
  await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("__manage");
  await sheet.getByLabel("New category").fill(name);
  await sheet.getByRole("button", { name: "Add", exact: true }).click();
  check(`stockroom ${label}: W6 add a category`, (await created) && (await toast(page, `Added ${name}`)));
  const fetched = await reloaded;
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "hidden" });
  const option = page.getByRole("combobox", { name: "Category", exact: true }).locator("option", { hasText: name });
  await option.first().waitFor({ state: "attached", timeout: 5000 }).catch(() => {});
  const options = await option.count();
  check(`stockroom ${label}: W6 the new category is in the filter`, fetched && options === 1, `list reloaded after the POST: ${fetched}; "${name}" options: ${options}`);
}

/** W1: Review drops any search and category, and lists the most urgent first. Exported so it can be run alone. */
export async function reviewChecks(page, label, check) {
  const category = page.getByRole("combobox", { name: "Category", exact: true });
  await page.getByRole("searchbox").fill("tape");
  await category.selectOption({ index: 1 });
  await page.waitForURL((u) => u.searchParams.get("q") === "tape" && u.searchParams.has("category"), { timeout: 5000 }).catch(() => {});
  const filtered = params(page).get("q") === "tape" && params(page).has("category");
  await page.getByRole("button", { name: /\bReview\b/ }).click();
  await page.getByText("10 of 60 products", { exact: true }).waitFor({ timeout: 5000 }).catch(() => {});
  const cleared = (await page.getByRole("searchbox").inputValue()) === "" && (await category.inputValue()) === "";
  check(`stockroom ${label}: W1 Review clears the search and category`, filtered && cleared && new URL(page.url()).search === "?status=low%2Cout&sort=days", page.url());
  const rows = await page.locator("main a[href*='product=']").filter({ visible: true }).evaluateAll((links) =>
    links.map((link) => {
      const row = link.closest("tr") ?? link;
      return { status: row.querySelector("[data-status]").dataset.status, days: Number(/(\d+) days?\b/.exec(row.innerText)?.[1] ?? Infinity) };
    }),
  );
  const rank = (r) => (r.status === "out" ? -1 : r.days);
  check(`stockroom ${label}: W1 Review puts what is out first, then the fewest days left`, rows.length === 10 && rows[0].status === "out" && rows.every((r, i) => i === 0 || rank(rows[i - 1]) <= rank(r)), JSON.stringify(rows));
}

/** The overview says everything at every width, the thumbnail's included, and money is only ever dinars with three decimals. */
export async function overviewChecks(browser, url, { check, withPage }) {
  await withPage(browser, { viewport: { width: 640, height: 700 }, reducedMotion: "reduce" }, async (page) => {
    await page.goto(`${url}/prototypes/stockroom`);
    await page.getByText("60 products", { exact: true }).waitFor();
    for (const width of [320, 375, 640, 704, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      const seen = await page.evaluate(() => {
        // Words for screen readers only are 1px wide.
        const texts = [...document.querySelectorAll("section[aria-labelledby=overview-heading] button span")];
        const money = texts.find((el) => /^[\d,]+\.\d+$/.test(el.textContent))?.textContent ?? "";
        return { cut: texts.filter((el) => el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== "visible").map((el) => el.textContent), money, page: document.querySelector("main").innerText };
      });
      check(`stockroom overview at ${width}: nothing is cut off`, seen.cut.length === 0, seen.cut.join(" | "));
      check(`stockroom overview at ${width}: the stock's value has three decimals, in KWD`, /^\d{1,3}(,\d{3})*\.\d{3}$/.test(seen.money) && seen.page.includes("KWD") && !/£|GBP|pence/.test(seen.page), seen.money);
    }
  });
}

/** W1–W9 in one layout and theme. */
async function workflowChecks(browser, url, { check, withPage, reset }, label, viewport, theme) {
  await reset();
  const mobile = viewport.width < 768;
  await withPage(browser, { viewport, hasTouch: mobile, colorScheme: theme, reducedMotion: "reduce" }, async (page, errors) => {
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
    await page.goto(`${url}/prototypes/stockroom`);
    await page.getByText("60 products", { exact: true }).waitFor();
    await page.locator("main [data-status]").filter({ visible: true }).first().waitFor();
    check(`stockroom ${label}: no horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await statusChecks(page, theme, label, check);

    // W1: the morning check
    await reviewChecks(page, label, check);
    const statuses = await page.locator("main [data-status]").evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => e.dataset.status));
    check(`stockroom ${label}: W1 need attention lists the 10 low and out`, (await countText(page)) === "10 of 60 products" && statuses.length === 10 && statuses.every((s) => s !== "in-stock"), `${await countText(page)} ${statuses}`);
    check(`stockroom ${label}: W1 the filter is in the URL`, params(page).get("status") === "low,out", page.url());

    // W5: search, filter, sort; the URL keeps it
    await page.reload();
    await page.getByText("10 of 60 products", { exact: true }).waitFor({ timeout: 5000 }).catch(() => {});
    check(`stockroom ${label}: W5 the filter survives a reload`, (await countText(page)) === "10 of 60 products");
    await page.getByRole("button", { name: /^All \d/ }).click();
    await page.getByRole("searchbox").fill("zzzz");
    await page.getByText("No matches.").waitFor({ timeout: 5000 }).catch(() => {});
    check(`stockroom ${label}: W5 no matches offers Clear filters`, (await page.getByRole("button", { name: "Clear filters" }).count()) === 1);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.getByRole("searchbox").fill("tape");
    await page.getByLabel("Sort by").selectOption("value");
    await page.waitForURL((u) => u.searchParams.get("q") === "tape" && u.searchParams.get("sort") === "value", { timeout: 5000 }).catch(() => {});
    check(`stockroom ${label}: W5 search and sort are in the URL`, params(page).get("q") === "tape" && params(page).get("sort") === "value", page.url());
    check(`stockroom ${label}: W5 search narrows the list`, /^\d of 60 products$/.test(await countText(page)), await countText(page));
    await page.getByRole("searchbox").fill("");
    await page.getByLabel("Sort by").selectOption("name");

    // W7, W8: a low product's sheet
    await page.getByRole("button", { name: /^Low \d/ }).click();
    const link = page.locator(mobile ? "main ul a" : "main tbody a").first();
    const name = (await link.innerText()).split("\n")[0];
    await link.click();
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("heading", { name: "History" }).waitFor();
    check(`stockroom ${label}: W7 the sheet is in the URL`, !!params(page).get("product"), page.url());
    check(`stockroom ${label}: W7 the sheet has the sparkline, described`, /Level over the last 30 days/.test((await sheet.getByRole("img").first().getAttribute("aria-label")) ?? ""));
    check(`stockroom ${label}: W7 history is shown`, (await sheet.locator("[data-movement]").count()) > 0);
    const suggested = await sheet.locator("dt", { hasText: "Suggested reorder" }).locator("xpath=following-sibling::dd").innerText();
    check(`stockroom ${label}: W8 a low product has a suggested reorder`, /^\d/.test(suggested), suggested);
    const sheetBox = await sheet.boundingBox();
    check(`stockroom ${label}: the sheet is a ${mobile ? "bottom sheet" : "side panel"}`, mobile ? sheetBox.y > 0 && sheetBox.width === viewport.width : sheetBox.x > 0 && sheetBox.height === viewport.height, JSON.stringify(sheetBox));

    // W2: receive
    const level = async () => Number((await sheet.locator(".text-4xl").innerText()).replace(/\D/g, ""));
    const before = await level();
    const firstRow = await sheet.locator("[data-movement]").first().getAttribute("data-movement");
    await sheet.getByLabel("Quantity received").fill("24");
    check(`stockroom ${label}: W2 the preview shows the result`, (await sheet.locator("p[aria-live]").innerText()) === `Level ${before} → ${before + 24}`);
    await sheet.getByRole("button", { name: "Record" }).click();
    check(`stockroom ${label}: W2 a toast confirms`, await toast(page, `Received 24 × ${name}`));
    const updated = await sheet
      .locator(".text-4xl", { hasText: new RegExp(`^${before + 24}\\b`) })
      .waitFor({ timeout: 5000 })
      .then(() => true, () => false);
    // The history reloads after the level: wait for a new first row.
    const newRow = sheet.locator(`[data-movement]:first-child:not([data-movement="${firstRow}"])`);
    const added = await newRow.waitFor({ timeout: 5000 }).then(async () => /Received/.test(await newRow.innerText()), () => false);
    check(`stockroom ${label}: W2 the level and history update`, updated && added);

    // W4: ship more than is on hand
    await sheet.getByText("Shipped", { exact: true }).click();
    await sheet.getByLabel("Quantity shipped").fill("99999");
    await sheet.getByRole("button", { name: "Record" }).click();
    const amount = sheet.getByLabel("Quantity shipped");
    await page.waitForFunction(() => document.querySelector("[aria-invalid=true]"));
    check(`stockroom ${label}: W4 overshipping is refused on the field, focused`, (await amount.getAttribute("aria-invalid")) === "true" && (await amount.evaluate((el) => el === document.activeElement)) && /on hand/.test(await sheet.locator("[id$=-amount-error]").innerText()));

    // W3: a count someone else overtook
    await sheet.getByText("Counted", { exact: true }).click();
    await sheet.getByLabel("Counted level").fill("3");
    const id = params(page).get("product");
    await page.evaluate(async (path) => fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ dataSetId: (await (await fetch("/api/stockroom/products")).json()).data.dataSetId, requestId: crypto.randomUUID(), type: "received", reason: "delivery", quantity: 1 }) }), `${API}/products/${id}/movements`);
    await sheet.getByRole("button", { name: "Record" }).click();
    const alert = sheet.getByRole("alert");
    await alert.waitFor();
    await sheet.getByRole("button", { name: "Keep my count" }).waitFor();
    check(`stockroom ${label}: W3 a stale count shows the conflict, with the level then and now`, /was [\d,]+ and is now [\d,]+/.test(await alert.innerText()), await alert.innerText());
    await sheet.getByRole("button", { name: "Keep my count" }).click();
    check(`stockroom ${label}: W3 Keep my count keeps the count typed`, (await sheet.getByLabel("Counted level").inputValue()) === "3");
    await sheet.getByRole("button", { name: "Record" }).click();
    check(`stockroom ${label}: W3 the count is recorded`, await toast(page, `Counted 3 × ${name}`));

    // Back closes the sheet; focus returns to the row
    await page.goBack();
    await sheet.waitFor({ state: "hidden" });
    check(`stockroom ${label}: Back closes the sheet and keeps the filter`, !params(page).get("product") && params(page).get("status") === "low", page.url());
    await page.getByRole("button", { name: /^All \d/ }).click();
    const row = page.locator(mobile ? "main ul a" : "main tbody a").nth(2);
    const rowName = (await row.innerText()).split("\n")[0];
    await row.focus();
    await page.keyboard.press("Enter");
    await sheet.getByRole("heading", { name: "History" }).waitFor();
    // Base UI moves focus in a frame after the sheet appears.
    const focused = await page.waitForFunction(() => !!document.activeElement?.closest("[role=dialog]"), null, { timeout: 2000 }).then(() => true, () => false);
    check(`stockroom ${label}: the sheet takes focus`, focused);
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
    check(`stockroom ${label}: Escape closes it and focus returns to the product`, (await page.evaluate(() => document.activeElement?.innerText ?? "")).startsWith(rowName) && !params(page).get("product"));

    // W6: add a product, add a category
    await page.getByRole("button", { name: /^All \d/ }).click();
    await page.getByRole("button", { name: "Add product" }).click();
    await sheet.getByRole("button", { name: "Add product" }).click();
    check(`stockroom ${label}: W6 an empty form focuses Name`, await sheet.getByLabel("Name").evaluate((el) => el === document.activeElement && el.getAttribute("aria-invalid") === "true"));
    await sheet.getByLabel("Name").fill("Check labels");
    await sheet.getByLabel("SKU").fill("chk-lbl");
    await sheet.getByLabel("Unit cost (KWD)").fill("3.20");
    await sheet.getByLabel("Reorder point").fill("4");
    await sheet.getByLabel("Opening level").fill("9");
    await sheet.getByRole("button", { name: "Add product" }).click();
    check(`stockroom ${label}: W6 add product`, (await toast(page, "Added Check labels")) && (await page.getByText("61 products", { exact: true }).waitFor({ timeout: 5000 }).then(() => true, () => false)));
    await sheet.waitFor({ state: "hidden" });
    await addCategoryChecks(page, label, check);

    // W9: reset, behind a confirm
    await page.getByRole("button", { name: "Reset demo data" }).click();
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    check(`stockroom ${label}: W9 reset restores the demo data`, (await toast(page, "Demo data reset")) && (await page.getByText("60 products", { exact: true }).waitFor({ timeout: 5000 }).then(() => true, () => false)));

    // The API's own refusals (409) are logged by the browser as failed loads; anything else is an error.
    const unexpected = errors.filter((e) => !/status of 409/.test(e));
    check(`stockroom ${label}: no console errors`, unexpected.length === 0, unexpected.join(" | "));
  });
}

/** The states the plan lists, forced with page.route(). */
async function stateChecks(browser, url, { check, withPage }) {
  const viewport = { width: 375, height: 740 };
  const products = `**${API}/products`;
  await withPage(browser, { viewport, hasTouch: true, reducedMotion: "reduce" }, async (page) => {
    let release;
    const held = new Promise((r) => (release = r));
    await page.route(products, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(`${url}/prototypes/stockroom`);
    const skeleton = await page
      .locator("main [aria-busy=true] .animate-pulse")
      .filter({ visible: true })
      .first()
      .waitFor({ timeout: 5000 })
      .then(() => true, () => false);
    check("stockroom state: loading shows a skeleton, marked busy", skeleton);
    release();
    await page.getByText("60 products", { exact: true }).waitFor();
    check("stockroom state: the skeleton gives way to the list", (await page.locator("main .animate-pulse").filter({ visible: true }).count()) === 0);
  });
  await withPage(browser, { viewport, hasTouch: true, reducedMotion: "reduce" }, async (page) => {
    let fail = true;
    await page.route(products, (route) => (fail ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "internal", message: "Something went wrong." } }) }) : route.continue()));
    await page.goto(`${url}/prototypes/stockroom`);
    const alert = page.getByRole("alert").filter({ hasText: "Couldn't load stock." });
    check("stockroom state: an error offers Try again", await alert.waitFor().then(() => true, () => false));
    fail = false;
    await page.getByRole("button", { name: "Try again" }).click();
    check("stockroom state: Try again loads the list", await page.getByText("60 products", { exact: true }).waitFor({ timeout: 5000 }).then(() => true, () => false));
  });
  await withPage(browser, { viewport, hasTouch: true, reducedMotion: "reduce" }, async (page) => {
    await page.route(products, async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      body.data.products = [];
      await route.fulfill({ response: res, json: body });
    });
    await page.goto(`${url}/prototypes/stockroom`);
    check("stockroom state: empty offers Add product", await page.getByText("No products yet.").waitFor().then(async () => (await page.getByRole("button", { name: "Add product" }).count()) === 2, () => false));
  });
  await withPage(browser, { viewport, hasTouch: true, reducedMotion: "reduce" }, async (page) => {
    await page.route(products, (route) => route.fulfill({ status: 401, contentType: "application/json", body: "{}" }));
    await page.goto(`${url}/prototypes/stockroom`);
    const link = page.getByRole("link", { name: "Sign in" });
    check("stockroom state: signed out links to sign-in and back", await link.waitFor().then(async () => /\/login\?next=%2Fprototypes%2Fstockroom/.test((await link.getAttribute("href")) ?? ""), () => false));
  });
  await withPage(browser, { viewport, hasTouch: true, reducedMotion: "reduce" }, async (page) => {
    await page.goto(`${url}/prototypes/stockroom?product=p_001`);
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("heading", { name: "History" }).waitFor();
    let release;
    const held = new Promise((r) => (release = r));
    let posts = 0;
    await page.route(`**${API}/products/p_001/movements`, async (route) => {
      posts++;
      await held;
      await route.abort("failed");
    });
    await sheet.getByLabel("Quantity received").fill("2");
    await sheet.getByRole("button", { name: "Record" }).click();
    const saving = sheet.getByRole("button", { name: "Saving…" });
    check("stockroom state: Saving… while a change is sent, and it can't be sent twice", (await saving.isDisabled()) && (await saving.click({ force: true, timeout: 500 }).then(() => true, () => true)) && posts === 1);
    release();
    check("stockroom state: a failed send is reported, not lost", await sheet.getByRole("alert").waitFor().then(async () => (await sheet.getByLabel("Quantity received").inputValue()) === "2", () => false));
  });
}

/** F3: the list filters inside view transitions; fast typing interrupts them. */
async function transitionChecks(browser, url, { check, withPage }) {
  await withPage(browser, { viewport: { width: 1280, height: 800 } }, async (page, errors) => {
    await page.goto(`${url}/prototypes/stockroom`);
    await page.getByText("60 products", { exact: true }).waitFor();
    await page.waitForTimeout(400);
    const search = page.getByRole("searchbox");
    const superseded = await typeThroughTransitions(page, search, "roll");
    check("stockroom: keystrokes interrupt running view transitions (the case under test)", superseded > 0, String(superseded));
    check("stockroom: an interrupted view transition throws no error", errors.length === 0, errors.join(" | "));
    check("stockroom: the interrupted search keeps every character and filters", (await search.inputValue()) === "roll" && /^\d+ of 60 products$/.test(await countText(page)), await countText(page));
  });
}

/** The table on wide screens: every column gets some of the width, and the headings stay with the numbers. */
export async function tableChecks(browser, url, { check, withPage }) {
  await withPage(browser, { viewport: { width: 1440, height: 900 } }, async (page, errors) => {
    await page.goto(`${url}/prototypes/stockroom`);
    await page.getByText("60 products", { exact: true }).waitFor();
    const table = () =>
      page.evaluate(() => {
        const heads = [...document.querySelectorAll("thead th")].filter((th) => th.checkVisibility());
        const table = document.querySelector("table").getBoundingClientRect().width;
        return {
          table: Math.round(table),
          product: heads[0].getBoundingClientRect().width / table,
          widths: heads.map((th) => Math.round(th.getBoundingClientRect().width)),
          cut: [...document.querySelectorAll("tbody a > span")].filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent),
          fits: document.documentElement.scrollWidth <= innerWidth,
        };
      });
    // By recent activity a time follows the SKU: the longest the first column gets.
    await page.getByLabel("Sort by").selectOption("recent");
    await page.waitForTimeout(500);
    const seen = [];
    for (const width of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      seen.push([width, await table()]);
    }
    const [[, small], ...wide] = seen;
    check("stockroom table: 976px wide at 1024px, and 1232px from 1280px up, without scrolling sideways", small.table === 976 && wide.every(([, t]) => t.table === 1232) && seen.every(([, t]) => t.fits), JSON.stringify(seen));
    check("stockroom table: the name has under a third of it, and no name or SKU is cut", seen.every(([, t]) => t.product < 1 / 3 && t.cut.length === 0), JSON.stringify(seen));
    check("stockroom table: every column is wider on a wide screen", wide.every(([, t]) => t.widths.every((w, i) => w > small.widths[i])), JSON.stringify(seen));

    for (const width of [768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => scrollTo({ top: 1500, behavior: "instant" }));
      const stuck = await page.evaluate(() => {
        const head = document.querySelector("thead").getBoundingClientRect();
        const level = [...document.querySelectorAll("thead button")].find((b) => b.textContent === "Level").getBoundingClientRect();
        const said = getComputedStyle(document.documentElement).scrollPaddingTop;
        return { scrolled: scrollY, top: head.top, bottom: head.bottom, header: document.querySelector("[data-trail-header]").getBoundingClientRect().bottom, said: parseFloat(said), onTop: document.elementFromPoint(level.x + 5, level.y + 22)?.closest("thead") !== null };
      });
      check(`stockroom table ${width}: the headings stay right below Trail's header`, stuck.scrolled === 1500 && stuck.top === stuck.header && stuck.onTop && stuck.said >= stuck.bottom, JSON.stringify(stuck));
      const covered = [];
      await page.locator("tbody a").nth(40).focus();
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press("Shift+Tab");
        const top = await page.evaluate(() => (document.activeElement.closest("tbody") ? document.activeElement.getBoundingClientRect().top - document.querySelector("thead").getBoundingClientRect().bottom : 0));
        if (top < 0) covered.push(top);
      }
      check(`stockroom table ${width}: Shift+Tab keeps the focused product clear of them`, covered.length === 0, covered.join());
    }

    // Sorting from there, with rows sliding under the headings, and the press answered.
    await page.evaluate(() => scrollTo({ top: 1500, behavior: "instant" }));
    const value = page.getByRole("columnheader").getByRole("button", { name: "Value" });
    await value.click();
    const [clip, stuck] = await page.evaluate(() => [getComputedStyle(document.documentElement, "::view-transition").clipPath, `inset(${document.querySelector("thead").getBoundingClientRect().bottom}px 0px 0px)`]);
    await value.click();
    await page.waitForTimeout(500);
    check("stockroom table: its headings sort from far down the list, twice in a row, and rows slide below them", (await page.locator("th[aria-sort]").getAttribute("aria-sort")) === "ascending" && clip === stuck, `${clip} ${stuck} ${await page.locator("th[aria-sort]").getAttribute("aria-sort")}`);
    check("stockroom table: no console errors", errors.length === 0, errors.join(" | "));
  });
}

/** Puts Stockroom's shared demo data back, as its own reset button does. */
export const resetStockroom = (url, session) => resetAll(client(url, session));

/** Stockroom's reliability groups, all of them or the ones named, then a reset. The long part of the suite. */
export async function stockroomReliability(browser, url, { check, withPage, session }, groups) {
  await stockroomReliabilityChecks(browser, url, { check, withPage, call: client(url, session) }, groups);
  await resetStockroom(url, session);
}

/**
 * Stockroom's basic checks: the API, each workflow at each size and theme,
 * states, transitions, the table and the overview. Then, unless `reliability`
 * is false, every reliability group, as one run always did.
 */
export async function stockroomChecks(browser, url, { check, withPage, session }, { reliability = true } = {}) {
  const call = client(url, session);
  const reset = async () => {
    await resetAll(call);
  };
  await apiChecks(url, session, check);
  for (const [size, viewport] of LAYOUTS) {
    for (const theme of THEMES) await workflowChecks(browser, url, { check, withPage, reset }, `${size} ${theme}`, viewport, theme);
  }
  await stateChecks(browser, url, { check, withPage });
  await transitionChecks(browser, url, { check, withPage });
  await tableChecks(browser, url, { check, withPage });
  await overviewChecks(browser, url, { check, withPage });
  if (reliability) await stockroomReliabilityChecks(browser, url, { check, withPage, call });
  await reset();
}
