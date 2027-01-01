// Stockroom's reliability checks for check:ui: answers that never arrive,
// arrive late or arrive after a reset, and input that must survive them.
// Each group starts from a reset. scripts/lib/stockroom-checks.mjs runs them.
//
// A "lost answer" lets the server save the change and then drops its reply,
// which is the case a retry can get wrong: the browser can't tell it from a
// request that never arrived.
const API = "/api/stockroom";
const MOBILE = { width: 375, height: 740 };
const DESKTOP = { width: 1280, height: 800 };

const settles = (promise) => promise.then(() => true, () => false);

/** Sends `method` requests for `path` to the server and drops the next `times` answers. */
async function loseAnswers(page, path, { method = "POST", times = 1, arrive = true } = {}) {
  const seen = { saved: 0, ids: [] };
  const handler = async (route) => {
    if (route.request().method() !== method || seen.ids.length >= times) return route.fallback();
    seen.ids.push(route.request().postDataJSON()?.requestId ?? null);
    if (arrive && (await route.fetch()).ok()) seen.saved++;
    await route.abort("failed");
  };
  await page.route(`**${API}${path}`, handler);
  return seen;
}

/** Holds answers for `path` until released; with `fail`, the request never arrives and the answer is a failure. */
async function hold(page, path, method, { fail = false } = {}) {
  let release;
  let arrived;
  const gate = new Promise((r) => (release = r));
  const started = new Promise((r) => (arrived = r));
  const answers = [];
  const answer = async (route) => {
    // The server has answered once `started` resolves; only the delivery is late.
    const response = fail ? null : await route.fetch();
    arrived();
    await gate;
    await (response ? route.fulfill({ response }) : route.abort("failed")).catch(() => {});
  };
  const handler = async (route) => {
    if (route.request().method() !== method) return route.fallback();
    answers.push(answer(route));
    await answers.at(-1);
  };
  await page.route(`**${API}${path}`, handler);
  const done = async () => {
    release();
    await Promise.all(answers);
    await page.unroute(`**${API}${path}`, handler);
  };
  return { started, release: done };
}

/** Long enough for a late answer to land and be drawn. */
const settled = (page) => page.waitForTimeout(300);

/** What the checks do on a page, by accessible name. */
function driver(page, url) {
  const sheet = page.getByRole("dialog");
  const active = () => page.evaluate(() => (document.activeElement?.getAttribute("aria-label") || document.activeElement?.labels?.[0]?.textContent || document.activeElement?.textContent || document.activeElement?.tagName || "").trim().slice(0, 40));
  return {
    sheet,
    active,
    button: (name) => sheet.getByRole("button", { name, exact: true }),
    /** Presses a message's button as someone who has read it: not within the moment that counts as a repeated click. */
    choose: async (name) => {
      const button = sheet.getByRole("button", { name, exact: true });
      await button.waitFor();
      await pause(page);
      await button.click();
    },
    alert: (text) => sheet.getByRole("alert").filter({ hasText: text }),
    note: (text) => sheet.getByRole("note").filter({ hasText: text }),
    amount: (label = "Quantity received") => sheet.getByLabel(label),
    level: async () => Number((await sheet.locator(".text-4xl").innerText()).replace(/\D/g, "")),
    levelIs: (n) => settles(sheet.locator(".text-4xl", { hasText: new RegExp(`^${n.toLocaleString("en-GB")}\\b`) }).waitFor({ timeout: 5000 })),
    title: () => sheet.getByRole("heading").first().innerText(),
    toast: (text) => settles(page.locator("[data-toast]", { hasText: text }).waitFor({ timeout: 5000 })),
    /** By its address: a new page, as from a link. */
    visit: async (id) => {
      await page.goto(`${url}/prototypes/stockroom${id ? `?product=${id}` : ""}`);
      await page.locator("main p[aria-live]").first().waitFor();
      if (id) await sheet.getByRole("heading", { name: "History" }).or(sheet.getByRole("heading", { name: "Edit product" })).waitFor();
    },
    /** Opens the categories. By role: a cold server's page holds a second, hidden copy of the select for a moment. */
    manage: async () => {
      await page.goto(`${url}/prototypes/stockroom`);
      await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("__manage");
      await sheet.waitFor();
    },
    /** From the list, so closing returns to it. */
    pick: async (id) => {
      await page.locator(`main a[href*="product=${id}"]`).filter({ visible: true }).first().click();
      await sheet.waitFor();
    },
    loaded: () => sheet.locator(".text-4xl").waitFor(),
    close: async (how = "Escape") => {
      if (how === "Escape") await page.keyboard.press("Escape");
      else if (how === "Back") await page.goBack();
      else if (how === "Close") await sheet.getByRole("button", { name: "Close" }).click();
      else await page.mouse.click(100, 20); // the backdrop, above the bottom sheet
      await sheet.waitFor({ state: "hidden" });
    },
    focusBecomes: (name) =>
      settles(page.waitForFunction((n) => (document.activeElement?.getAttribute("aria-label") || document.activeElement?.labels?.[0]?.textContent || document.activeElement?.textContent || "").trim() === n, name, { timeout: 3000 })),
  };
}

/** Someone else, using the API directly. */
function someoneElse(call) {
  const data = async () => (await call(`${API}/products`)).json.data;
  const post = async (path, body) => call(`${API}${path}`, { method: "POST", body: { dataSetId: (await data()).dataSetId, requestId: crypto.randomUUID(), ...body } });
  return {
    reset: async () => call(`${API}/reset`, { method: "POST", body: { dataSetId: (await data()).dataSetId } }),
    data,
    product: async (id) => (await call(`${API}/products/${id}`)).json.data,
    /** Another copy of a request, exactly as it was sent. */
    deliver: (id, body) => call(`${API}/products/${id}/movements`, { method: "POST", body }),
    receive: (id, quantity) => post(`/products/${id}/movements`, { type: "received", reason: "delivery", quantity }),
    addCategory: async (name) => (await post("/categories", { name })).json.data,
    ship: (id, quantity) => post(`/products/${id}/movements`, { type: "shipped", reason: "order", quantity }),
    add: async (name, sku, openingLevel = 10) => (await post("/products", { name, sku, categoryId: "c_01", unit: "each", unitCost: 100, reorderPoint: 1, openingLevel })).json.data,
    category: async (id) => (await data()).categories.find((c) => c.id === id),
    rename: async (id, name) => call(`${API}/categories/${id}`, { method: "PATCH", body: { dataSetId: (await data()).dataSetId, requestId: crypto.randomUUID(), version: (await data()).categories.find((c) => c.id === id).version, name } }),
    /** Another copy of an edit or a rename, exactly as it was sent. */
    patch: (path, body) => call(`${API}${path}`, { method: "PATCH", body }),
    edit: async (id, changes) => call(`${API}/products/${id}`, { method: "PATCH", body: { requestId: crypto.randomUUID(), dataSetId: (await data()).dataSetId, version: (await call(`${API}/products/${id}`)).json.data.product.version, ...changes } }),
  };
}

/** A change saved by the server whose answer is lost is never saved twice. */
async function lostAnswerChecks(open, other, check) {
  const say = (text) => `stockroom retry: ${text}`;
  await open(MOBILE, async (page, d) => {
    await d.visit("p_001");
    const start = await d.level();
    const lost = await loseAnswers(page, "/products/p_001/movements");
    await d.amount().fill("24");
    await d.button("Record").click();
    const told = await settles(d.alert("It may have been recorded").waitFor({ timeout: 5000 }));
    check(say("a lost answer says it may have been recorded"), told && lost.saved === 1);
    const seen = await d.alert("It may have been recorded").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) && r.bottom <= innerHeight;
    });
    check(say("on a phone, the message is in view"), seen);
    await d.sheet.getByLabel("Note").fill("PO-4117");
    await d.button("Record").click();
    const already = d.alert("Already recorded: Received 24");
    check(say("the entry edited before the retry is not recorded again, and the page says so"), (await settles(already.waitFor({ timeout: 5000 }))) && (await d.levelIs(start + 24)) && (await other.product("p_001")).product.level === start + 24, `${start} → ${(await other.product("p_001")).product.level}`);
    check(say("what was typed is still there"), (await d.amount().inputValue()) === "24" && (await d.sheet.getByLabel("Note").inputValue()) === "PO-4117");
    await d.choose("Record this too");
    check(say("Record this too records the edited entry, once"), (await d.toast("Received 24")) && (await d.levelIs(start + 48)) && (await other.product("p_001")).product.level === start + 48);
  });

  await open(MOBILE, async (page, d) => {
    for (const [id, how] of [["p_002", "closed and reopened"], ["p_003", "page reloaded"], ["p_004", "cleared and typed again"]]) {
      await d.visit();
      await d.pick(id);
      await d.loaded();
      const start = await d.level();
      const lost = await loseAnswers(page, `/products/${id}/movements`);
      await d.amount().fill("7");
      await d.button("Record").click();
      await d.alert("It may have been recorded").waitFor();
      if (how === "closed and reopened") {
        await d.close();
        await d.pick(id);
        await d.loaded();
      } else if (how === "page reloaded") {
        await page.reload();
        await d.loaded();
      } else {
        await d.close();
        await d.pick(id);
        await d.note("Kept from earlier").waitFor();
        await d.button("Clear").click();
        await d.amount().fill("7");
      }
      const kept = await d.amount().inputValue();
      const level = async () => (await other.product(id)).product.level;
      const retry = page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith(`/products/${id}/movements`));
      await d.button("Record").click();
      const sent = (await retry).postDataJSON().requestId;
      check(say(`${how}, it goes again under its own id`), sent === lost.ids[0], `${lost.ids[0]} → ${sent}`);
      const already = await settles(d.alert("Already recorded: Received 7").waitFor({ timeout: 5000 }));
      const received = await page.locator("[data-toast]", { hasText: "Received 7" }).count();
      check(say(`${how}, the page says it was already recorded, not that it was received again`), already && received === 0);
      check(say(`${how}, then retried, a delivery counts once`), lost.saved === 1 && kept === "7" && (await level()) === start + 7 && (await d.levelIs(start + 7)), `${start} → ${await level()}, kept "${kept}"`);
      await d.choose("Record another");
      await d.toast("Received 7");
      check(say(`${how}, a genuine second delivery is added to the stock`), (await level()) === start + 14 && (await d.levelIs(start + 14)), `${start} → ${await level()}`);
    }
  });

  await open(MOBILE, async (page, d) => {
    await d.visit("p_008");
    const start = await d.level();
    await loseAnswers(page, "/products/p_008/movements");
    await d.amount().fill("7");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    let signedOut = true;
    await page.route(`**${API}/products/p_008/movements`, (route) => (signedOut ? route.fulfill({ status: 401, contentType: "application/json", body: "{}" }) : route.fallback()));
    await d.button("Record").click();
    await d.alert("signed out").waitFor();
    signedOut = false;
    await d.visit("p_008");
    await d.button("Clear").click();
    await d.amount().fill("7");
    await d.button("Record").click();
    check(say("signed out on the retry, then signed in, it still counts once"), (await settles(d.alert("Already recorded").waitFor({ timeout: 5000 }))) && (await other.product("p_008")).product.level === start + 7);
  });

  await open(MOBILE, async (page, d) => {
    await d.visit("p_005");
    const start = await d.level();
    const lost = await loseAnswers(page, "/products/p_005/movements", { arrive: false });
    await d.amount().fill("5");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await d.amount().fill("6");
    await d.button("Record").click();
    check(say("a request that never arrived is recorded on the retry, as edited"), lost.saved === 0 && (await d.toast("Received 6")) && (await other.product("p_005")).product.level === start + 6);
    await d.amount().fill("6");
    await d.button("Record").click();
    check(say("once confirmed, the same again is a new delivery"), (await d.levelIs(start + 12)) && (await other.product("p_005")).product.level === start + 12);
  });

  await open(MOBILE, async (page, d) => {
    await d.visit("p_009");
    const start = await d.level();
    await loseAnswers(page, "/products/p_009/movements");
    await d.amount().fill("7");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await d.amount().fill("");
    const note = d.note("No answer came for Received 7");
    check(say("clearing the form keeps the unanswered entry in view"), await settles(note.waitFor({ timeout: 3000 })));
    await d.close();
    await page.reload();
    await d.visit("p_009");
    check(say("and so do closing and reloading"), await settles(note.waitFor({ timeout: 3000 })));
    await d.amount().fill("3");
    await d.button("Record").click();
    await d.alert("Already recorded: Received 7").waitFor();
    check(say("another entry is checked against it first, and isn't lost"), (await other.product("p_009")).product.level === start + 7 && (await d.amount().inputValue()) === "3");
    await d.choose("Record this too");
    await d.toast("Received 3");
    check(say("then recorded on its own"), (await other.product("p_009")).product.level === start + 10 && (await note.count()) === 0);
  });

  await open(MOBILE, async (page, d) => {
    await d.visit("p_010");
    const start = await d.level();
    await loseAnswers(page, "/products/p_010/movements");
    await d.sheet.getByText("Shipped", { exact: true }).click();
    await d.amount("Quantity shipped").fill(`${start}`);
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await d.button("Record").click();
    const already = await settles(d.alert("Already recorded: Shipped").waitFor({ timeout: 5000 }));
    check(say("shipping all there was, retried, isn't refused for having none left"), already && (await other.product("p_010")).product.level === 0);
  });

  await open(MOBILE, async (page, d) => {
    await page.clock.install();
    await d.visit("p_006");
    await page.route(`**${API}/products/p_006/movements`, () => {});
    await d.amount().fill("2");
    await d.button("Record").click();
    await d.button("Saving…").waitFor();
    await page.clock.runFor(16_000);
    check(say("an answer that never comes stops waiting and says so"), await settles(d.alert("took too long").waitFor({ timeout: 5000 })));
  });

  await open(MOBILE, async (page, d) => {
    await d.visit();
    await page.getByRole("button", { name: "Add product" }).first().click();
    const lost = await loseAnswers(page, "/products");
    for (const [label, text] of [["Name", "Retry tape"], ["SKU", "RTY-1"], ["Unit cost (KWD)", "1.10"], ["Reorder point", "2"], ["Opening level", "8"]]) await d.sheet.getByLabel(label).fill(text);
    await d.button("Add product").click();
    await d.alert("It may have been saved").waitFor();
    await d.button("Add product").click();
    const added = await d.toast("Already added Retry tape");
    const same = (await other.data()).products.filter((p) => p.sku === "RTY-1");
    check(say("a product is added once, and the retry isn't told its own SKU is taken"), lost.saved === 1 && added && same.length === 1 && same[0].level === 8, JSON.stringify(same.map((p) => p.level)));

    await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("__manage");
    const lostCategory = await loseAnswers(page, "/categories");
    await d.sheet.getByLabel("New category").fill("Garden");
    await d.button("Add").click();
    await d.sheet.getByText("It may have been added").waitFor();
    await d.button("Add").click();
    check(say("a category is added once"), lostCategory.saved === 1 && (await d.toast("Already added Garden")) && (await other.data()).categories.filter((c) => c.name === "Garden").length === 1);
    await d.close();

    await d.pick("p_007");
    await d.loaded();
    await d.button("Edit").click();
    const lostEdit = await loseAnswers(page, "/products/p_007", { method: "PATCH" });
    await d.sheet.getByLabel("Name").fill("Renamed once");
    await d.button("Save changes").click();
    await d.alert("It may have been saved").waitFor();
    await d.button("Save changes").click();
    check(say("an edit isn't a conflict with itself"), lostEdit.saved === 1 && (await d.toast("Saved Renamed once")));

    const lostAgain = await loseAnswers(page, "/products/p_007", { method: "PATCH" });
    await d.button("Edit").click();
    await d.sheet.getByLabel("Name").fill("Renamed twice");
    await d.button("Save changes").click();
    await d.alert("It may have been saved").waitFor();
    await d.sheet.getByLabel("Name").fill("Renamed once");
    await d.button("Save changes").click();
    // The form closes once it is saved (the same toast may still show from before).
    await d.button("Edit").waitFor();
    const { name } = (await other.product("p_007")).product;
    check(say("putting the old name back after a lost answer puts it back"), lostAgain.saved === 1 && name === "Renamed once", name);
  });
}

/** Putting back what was typed before a reset leaves entries still waiting for an answer alone. */
async function unresolvedChecks(open, other, check) {
  const say = (text) => `stockroom unresolved: ${text}`;
  /** Typed 9, then a reset: "Use it here" is offered for it. */
  const setUp = async (page, d, id) => {
    await d.visit(id);
    await d.loaded();
    await d.amount().fill("9");
    await other.reset();
    await page.reload();
    await d.loaded();
    await d.button("Use it here").waitFor();
    return (await other.product(id)).product.level;
  };
  const levelOf = async (id) => (await other.product(id)).product.level;
  const ids = (page, id) => {
    const sent = [];
    page.on("request", (r) => r.method() === "POST" && r.url().endsWith(`/products/${id}/movements`) && sent.push(r.postDataJSON()));
    return sent;
  };

  for (const reload of [false, true]) {
    const id = reload ? "p_022" : "p_021";
    const how = reload ? ", reloaded" : "";
    await open(DESKTOP, async (page, d) => {
      const start = await setUp(page, d, id);
      const sent = ids(page, id);
      const lost = await loseAnswers(page, `/products/${id}/movements`);
      await d.amount().fill("7");
      await d.button("Record").click();
      await d.alert("It may have been recorded").waitFor();
      await d.amount().fill("");
      const waiting = d.note("No answer came for Received 7");
      await waiting.waitFor();
      await d.choose("Use it here");
      check(say(`Use it here keeps the warning about the entry without an answer${how}`), (await d.amount().inputValue()) === "9" && (await settles(waiting.waitFor({ timeout: 2000 }))));
      if (reload) {
        await page.reload();
        await d.loaded();
        check(say("and so does a reload after it"), await settles(waiting.waitFor({ timeout: 2000 })));
      }
      await d.amount().fill("7");
      await d.button("Record").click();
      check(say(`the first entry goes again under its own id, and is reported as already recorded${how}`), (await settles(d.alert("Already recorded: Received 7").waitFor({ timeout: 5000 }))) && lost.saved === 1 && sent.at(-1).requestId === lost.ids[0] && (await levelOf(id)) === start + 7, `${start} → ${await levelOf(id)}`);
      await d.choose("Done");
      await d.amount().fill("9");
      await d.button("Record").click();
      await d.toast("Received 9");
      check(say(`the stock is right once both are recorded: 7 and 9${how}`), (await levelOf(id)) === start + 16 && (await d.levelIs(start + 16)), `${start} → ${await levelOf(id)}`);
      await d.amount().fill("7");
      await d.button("Record").click();
      check(say(`and a genuine new delivery of 7 is a request of its own${how}`), (await d.levelIs(start + 23)) && (await levelOf(id)) === start + 23 && sent.at(-1).requestId !== lost.ids[0], `${start} → ${await levelOf(id)}`);
    });
  }

  await open(DESKTOP, async (page, d) => {
    const start = await setUp(page, d, "p_023");
    await loseAnswers(page, "/products/p_023/movements");
    await d.amount().fill("7");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await d.amount().fill("");
    await d.choose("Use it here");
    await d.button("Record").click();
    const told = await settles(d.alert("Already recorded: Received 7").waitFor({ timeout: 5000 }));
    check(say("recording what was put back is checked against the first entry, which was recorded"), told && (await levelOf("p_023")) === start + 7 && (await d.amount().inputValue()) === "9", `${start} → ${await levelOf("p_023")}`);
    await d.choose("Record this too");
    await d.levelIs(start + 16);
    check(say("then recorded as well, each once"), (await levelOf("p_023")) === start + 16, `${start} → ${await levelOf("p_023")}`);
  });

  await open(DESKTOP, async (page, d) => {
    const start = await setUp(page, d, "p_024");
    const sent = ids(page, "p_024");
    await loseAnswers(page, "/products/p_024/movements", { arrive: false });
    await d.amount().fill("7");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await d.amount().fill("");
    await d.choose("Use it here");
    await d.button("Record").click();
    check(say("an entry that never arrived is reported as not recorded, not dropped"), (await settles(d.alert("Not recorded: Received 7").waitFor({ timeout: 5000 }))) && (await levelOf("p_024")) === start + 9, `${start} → ${await levelOf("p_024")}`);
    const late = await other.deliver("p_024", sent[0]);
    check(say("and can't be recorded after that, should it arrive"), late.status === 409 && (await levelOf("p_024")) === start + 9, `${late.status}, ${start} → ${await levelOf("p_024")}`);
    await d.close();
    await page.reload();
    await d.visit("p_024");
    check(say("the report is still there after closing and reloading"), await settles(d.alert("Not recorded: Received 7").waitFor({ timeout: 3000 })));
    await d.choose("Put it back");
    await d.button("Record").click();
    await d.toast("Received 7");
    check(say("put back, it is recorded once"), (await levelOf("p_024")) === start + 16, `${start} → ${await levelOf("p_024")}`);
  });

  await open(DESKTOP, async (page, d) => {
    const start = await setUp(page, d, "p_025");
    const slow = await hold(page, "/products/p_025/movements", "POST");
    await d.amount().fill("7");
    await d.button("Record").click();
    await slow.started;
    const during = await d.button("Use it here").count();
    await slow.release();
    await d.toast("Received 7");
    check(say("it can't replace an entry being sent"), during === 0 && (await levelOf("p_025")) === start + 7);
    await loseAnswers(page, "/products/p_025/movements");
    await d.amount().fill("4");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await d.button("Record").click();
    await d.alert("Already recorded: Received 4").waitFor();
    check(say("nor the news that one was already recorded"), (await d.button("Use it here").count()) === 0);
    await d.choose("Done");
    await d.choose("Use it here");
    await d.button("Record").click();
    await d.levelIs(start + 20);
    check(say("once that is read, it can be used, and each counts once"), (await levelOf("p_025")) === start + 20, `${start} → ${await levelOf("p_025")}`);
  });
}

/** What the user was told was refused stays refused, whatever arrives later. */
async function refusedChecks(open, other, check) {
  const say = (text) => `stockroom refused: ${text}`;
  for (const arrives of ["after the retry was refused", "before it, and its refusal is lost"]) {
    const id = arrives.startsWith("after") ? "p_031" : "p_032";
    await open(DESKTOP, async (page, d) => {
      const level = async () => (await other.product(id)).product.level;
      await d.visit(id);
      await d.loaded();
      const start = await level();
      const sent = [];
      page.on("request", (r) => r.method() === "POST" && r.url().endsWith(`/products/${id}/movements`) && sent.push(r.postDataJSON()));
      await loseAnswers(page, `/products/${id}/movements`, { arrive: !arrives.startsWith("after") });
      await d.sheet.getByText("Shipped", { exact: true }).click();
      await d.amount("Quantity shipped").fill(`${start + 10}`);
      await d.button("Record").click();
      await d.alert("It may have been recorded").waitFor();
      if (arrives.startsWith("after")) {
        await d.button("Record").click();
        await d.sheet.getByText(`Only ${start.toLocaleString("en-GB")} on hand`).first().waitFor();
        await other.receive(id, 20);
      } else {
        await other.receive(id, 20);
        await d.button("Record").click();
        await d.alert("This was refused the first time").waitFor({ timeout: 5000 }).catch(() => {});
      }
      const late = await other.deliver(id, sent[0]);
      check(say(`a shipment refused for lack of stock isn't made once there is more (${arrives})`), late.status === 409 && (await level()) === start + 20, `${late.status}, ${start} + 20 → ${await level()}`);
      await d.button("Record").click();
      const made = await d.levelIs(10);
      check(say(`asked for again, it is made once, as a new request (${arrives})`), made && (await level()) === 10 && sent.at(-1).requestId !== sent[0].requestId, `${await level()}`);
      await other.receive(id, start + 20);
      for (const body of sent) await other.deliver(id, body);
      check(say(`and no copy of any of them ships again (${arrives})`), (await level()) === start + 30, `${await level()}`);
    });
  }
}

/** Answers for one product never show under another. */
async function switchingChecks(open, other, check) {
  const say = (text) => `stockroom switching: ${text}`;
  const names = Object.fromEntries((await other.data()).products.map((p) => [p.id, p]));
  const shows = async (page, d, id) => {
    await settled(page);
    return (await d.title()) === names[id].name && (await d.level()) === names[id].level && (await d.sheet.locator("[aria-busy=true]").count()) === 0;
  };

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    const slow = await hold(page, "/products/p_011", "GET");
    await d.pick("p_011");
    await slow.started;
    await d.close();
    await d.pick("p_012");
    await d.loaded();
    await slow.release();
    check(say("a slow first load doesn't replace the next product"), await shows(page, d, "p_012"));
  });

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await d.pick("p_011");
    await d.loaded();
    const slow = await hold(page, "/products/p_011", "GET");
    await d.amount().fill("3");
    await d.button("Record").click();
    await slow.started;
    await d.close();
    await d.pick("p_012");
    await d.loaded();
    await slow.release();
    check(say("a slow refresh after recording doesn't replace the next product"), await shows(page, d, "p_012"));
  });

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await d.pick("p_013");
    await d.loaded();
    const slow = await hold(page, "/products/p_013/movements", "POST");
    await d.amount().fill("3");
    await d.button("Record").click();
    await slow.started;
    await d.close();
    await d.pick("p_012");
    await d.loaded();
    await d.amount().fill("41");
    await slow.release();
    const told = await d.toast("Received 3");
    check(say("a slow save reports its own product and leaves the next one alone"), told && (await shows(page, d, "p_012")) && (await d.amount().inputValue()) === "41");
    await d.close();
    await d.pick("p_013");
    await d.loaded();
    check(say("the saved entry isn't left in its form"), (await d.amount().inputValue()) === "" && (await d.level()) === names.p_013.level + 3);
  });

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await d.pick("p_015");
    await d.loaded();
    await d.button("Edit").click();
    await d.sheet.getByLabel("Reorder point").fill("33");
    const slow = await hold(page, "/products/p_015", "PATCH");
    await d.button("Save changes").click();
    await slow.started;
    await other.receive("p_015", 5);
    await d.close();
    await d.pick("p_015");
    await d.loaded();
    await slow.release();
    await d.toast("Saved");
    await settled(page);
    const { level } = (await other.product("p_015")).product;
    check(say("a slow save's older answer doesn't bring back the older level"), level === names.p_015.level + 5 && (await d.level()) === level, `${await d.level()} shown, ${level} on the server`);
  });
}

/** After a reset, an id can be another product: nothing typed before lands on it. */
async function resetChecks(open, other, check) {
  const say = (text) => `stockroom reset: ${text}`;
  await open(MOBILE, async (page, d) => {
    const mine = await other.add("Mine", "MINE-1");
    await d.visit(mine.id);
    await d.amount().fill("50");
    await other.reset();
    const theirs = await other.add("Theirs", "THEIRS-1");
    check(say("the new product has the old one's id and version (the case under test)"), theirs.id === mine.id && theirs.version === mine.version);
    await d.button("Record").click();
    const refused = await settles(d.alert("demo data was reset").waitFor({ timeout: 5000 }));
    check(say("a delivery typed for the old product is refused, and kept"), refused && (await d.amount().inputValue()) === "50" && (await other.product(theirs.id)).product.level === 10);
    await d.choose("Show the current data");
    await d.sheet.getByRole("heading", { name: "Theirs" }).waitFor();
    const note = d.note("Typed for Mine before the demo data was reset: Received 50");
    check(say("the current product shows, with the old entry named but not applied"), (await settles(note.waitFor({ timeout: 3000 }))) && (await d.amount().inputValue()) === "" && (await d.button("Use it here").count()) === 0);
    check(say("focus stays in the sheet, on nothing Enter would press"), await focusRests(page), await d.active());
    await d.choose("Discard");
    check(say("Discard clears it"), await settles(note.waitFor({ state: "hidden", timeout: 3000 })));
  });

  await open(MOBILE, async (page, d) => {
    await other.reset();
    const mine = await other.add("Mine", "MINE-2");
    await d.visit(mine.id);
    await d.button("Edit").click();
    await d.sheet.getByLabel("Name").fill("My new name");
    await other.reset();
    const theirs = await other.add("Theirs", "THEIRS-2");
    await d.button("Save changes").click();
    await d.alert("demo data was reset").waitFor();
    await d.choose("Review");
    const note = await settles(d.note("for Mine: Name: My new name.").waitFor({ timeout: 5000 }));
    check(say("an edit typed for the old product isn't applied, and is still shown"), note && (await d.sheet.getByLabel("Name").inputValue()) === "Theirs" && (await other.product(theirs.id)).product.name === "Theirs");
    await d.choose("Discard");
    check(say("Discard with the edit form open moves focus to its heading"), await d.focusBecomes("Edit product"), await d.active());
  });

  await open(MOBILE, async (page, d) => {
    await d.visit("p_021");
    const start = await d.level();
    const lost = await loseAnswers(page, "/products/p_021/movements");
    await d.amount().fill("9");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await other.reset();
    await d.button("Record").click();
    await d.alert("demo data was reset").waitFor();
    check(say("a retry from before the reset isn't recorded after it"), lost.saved === 1 && (await other.product("p_021")).product.level === start);
    await d.choose("Show the current data");
    await d.choose("Use it here");
    check(say("for the same product, the entry can be used again"), (await d.amount().inputValue()) === "9");
    await d.button("Record").click();
    check(say("and is recorded once"), (await d.toast("Received 9")) && (await other.product("p_021")).product.level === start + 9);
  });

  for (const [what, method] of [["an edit", "PATCH"], ["a delivery", "POST"]]) {
    await open(DESKTOP, async (page, d) => {
      await other.reset();
      const mine = await other.add("Mine", "MINE-3");
      await d.visit();
      await d.pick(mine.id);
      await d.loaded();
      const slow = await hold(page, method === "PATCH" ? `/products/${mine.id}` : `/products/${mine.id}/movements`, method);
      if (method === "PATCH") {
        await d.button("Edit").click();
        await d.sheet.getByLabel("Name").fill("Mine edited");
        await d.button("Save changes").click();
      } else {
        await d.amount().fill("50");
        await d.button("Record").click();
      }
      await slow.started;
      await d.close();
      await other.reset();
      const theirs = await other.add("Theirs", "THEIRS-3");
      await d.pick(theirs.id);
      await d.sheet.getByRole("heading", { name: "Theirs" }).waitFor();
      await slow.release();
      check(say(`${what} answered after it is reported as from before`), await d.toast("the demo data has been reset since"));
      await settled(page);
      check(say(`and doesn't change the new product shown under the same id (${what})`), theirs.id === mine.id && (await d.title()) === "Theirs" && (await d.level()) === 10, `${await d.title()}, ${await d.level()}`);
      await d.amount().fill("5");
      await d.button("Record").click();
      await d.toast("Received 5 × Theirs");
      const now = (await other.product(theirs.id)).product;
      check(say(`and what is recorded next lands on the product named (${what})`), now.name === "Theirs" && now.level === 15 && (await d.levelIs(15)), `${now.name} ${now.level}`);
    });
  }

  await open(MOBILE, async (page, d) => {
    await d.visit();
    await page.getByRole("button", { name: "Add product" }).first().click();
    for (const [label, text] of [["Name", "After reset"], ["SKU", "AFT-1"], ["Unit cost (KWD)", "1.10"], ["Reorder point", "2"]]) await d.sheet.getByLabel(label).fill(text);
    await other.reset();
    await d.button("Add product").click();
    await d.alert("demo data was reset").waitFor();
    const list = `**${API}/products`;
    const fail = (route) => (route.request().method() === "GET" ? route.abort("failed") : route.fallback());
    await page.route(list, fail);
    await d.choose("Review");
    const told = await settles(d.alert("Couldn't load the latest").waitFor({ timeout: 5000 }));
    check(say("a failed Review keeps its warning, and says it failed"), told && (await d.button("Review").count()) === 1);
    await page.unroute(list, fail);
    await d.choose("Review");
    await d.alert("Couldn't load").waitFor({ state: "hidden" });
    await d.choose("Add product");
    check(say("and once it succeeds, the product is added"), (await d.toast("Added After reset")) && (await other.data()).products.filter((p) => p.sku === "AFT-1").length === 1);
  });

  await open(MOBILE, async (page, d) => {
    const garden = await other.addCategory("Garden");
    await d.visit();
    await page.getByRole("combobox", { name: "Category", exact: true }).selectOption(garden.id);
    await page.getByText("No matches.").waitFor();
    await other.reset();
    await page.reload();
    await page.getByText(/^\d+ products$/).first().waitFor();
    const gone = await settles(page.waitForFunction(() => !location.search.includes("category"), null, { timeout: 3000 }));
    const next = await other.addCategory("Tomorrow's");
    await page.reload();
    const all = await settles(page.getByText(/^\d+ products$/).first().waitFor({ timeout: 5000 }));
    check(say("a category filter from before leaves the address, and never matches a newer category"), gone && next.id === garden.id && all, page.url());
  });

  await open(MOBILE, async (page, d) => {
    await d.visit();
    await other.reset();
    await other.receive("p_022", 1);
    const { version } = (await other.product("p_022")).product;
    await page.getByRole("button", { name: "Reset demo data" }).click();
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    check(say("pressed on an old page, it doesn't wipe what was done since"), (await d.toast("already been reset")) && (await other.product("p_022")).product.version === version);
  });
}

/** Nothing typed is lost without the user choosing to. */
async function inputChecks(open, other, check) {
  const say = (text) => `stockroom input: ${text}`;
  await open(MOBILE, async (page, d) => {
    await d.visit();
    for (const [i, how] of ["Escape", "Back", "Close", "the backdrop"].entries()) {
      await d.pick("p_031");
      await d.loaded();
      const already = await d.amount().inputValue();
      await d.amount().fill(`${i + 4}`);
      await d.close(how);
      check(say(`${how} keeps a typed quantity`), already === (i === 0 ? "" : `${i + 3}`), already);
    }
    await d.pick("p_032");
    await d.loaded();
    check(say("it belongs to its own product"), (await d.amount().inputValue()) === "");
    await d.close();
    await d.pick("p_031");
    await d.note("Kept from earlier").waitFor();
    await d.amount().fill("");
    await d.amount().fill("5");
    check(say("what is typed now isn't called kept from earlier"), (await d.note("Kept from earlier").count()) === 0);
    await d.close();

    await d.pick("p_033");
    await d.loaded();
    await d.button("Edit").click();
    await d.sheet.getByLabel("Name").fill("Half typed");
    await d.close();
    await other.receive("p_033", 1);
    await d.pick("p_033");
    const back = await settles(d.note("Kept from earlier, not saved yet").waitFor({ timeout: 5000 }));
    check(say("Escape keeps an edit, and the product opens on it"), back && (await d.sheet.getByLabel("Name").inputValue()) === "Half typed");
    await d.button("Save changes").click();
    check(say("someone's delivery meanwhile is no conflict with the edit"), await d.toast("Saved Half typed"));
    await d.close();

    await page.getByRole("button", { name: "Add product" }).first().click();
    await d.sheet.getByLabel("Name").fill("New thing");
    await d.close();
    await page.getByRole("button", { name: "Add product" }).first().click();
    check(say("Escape keeps a new product"), (await d.sheet.getByLabel("Name").inputValue()) === "New thing");
    await d.button("Cancel").click();
    await d.sheet.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Add product" }).first().click();
    check(say("Cancel discards it"), (await d.sheet.getByLabel("Name").inputValue()) === "");
    await d.close();

    const manage = () => page.getByRole("combobox", { name: "Category", exact: true }).selectOption("__manage");
    await manage();
    await d.button("Rename Cleaning").click();
    await d.sheet.getByLabel("New name for Cleaning").fill("Janitorial");
    await d.sheet.getByLabel("New category").fill("Garden");
    await d.close();
    await manage();
    check(say("Escape keeps category names"), (await d.sheet.getByLabel("New name for Cleaning").inputValue()) === "Janitorial" && (await d.sheet.getByLabel("New category").inputValue()) === "Garden");
  });

  await open(MOBILE, async (page, d) => {
    await d.visit("p_034");
    await d.sheet.getByText("Counted", { exact: true }).click();
    await d.amount("Counted level").fill("3");
    await other.receive("p_034", 1);
    await page.route(`**${API}/products/p_034`, (route) => route.abort("failed"));
    await d.button("Record").click();
    await d.alert("changed since you opened").waitFor();
    await d.choose("Review");
    const told = await settles(d.alert("Couldn't refresh").waitFor({ timeout: 5000 }));
    check(say("a failed refresh keeps the count, and says what is shown may be old"), told && (await d.amount("Counted level").inputValue()) === "3");
    await page.unroute(`**${API}/products/p_034`);
    await d.button("Try again").click();
    await d.alert("Couldn't refresh").waitFor({ state: "hidden" });
    await d.choose("Keep my count");
    await d.button("Record").click();
    check(say("and the count can then be recorded"), await d.toast("Counted 3"));

    await d.visit("p_035");
    const slow = await hold(page, "/products/p_035/movements", "POST");
    await d.amount().fill("2");
    await d.button("Record").click();
    await slow.started;
    await d.sheet.getByLabel("Note").focus();
    await page.keyboard.type("late");
    const during = await d.sheet.getByLabel("Note").inputValue();
    const locked = await d.sheet.getByLabel("Note").evaluate((el) => el.readOnly);
    await slow.release();
    await d.toast("Received 2");
    check(say("while saving, fields can't take input that would be lost"), locked && during === "" && (await other.product("p_035")).movements[0].note === undefined, during);

    await d.visit();
    await d.pick("p_036");
    await d.loaded();
    let fail;
    const held = new Promise((r) => (fail = r));
    await page.route(`**${API}/products/p_036/movements`, async (route) => (await held, route.abort("failed")));
    await d.amount().fill("6");
    await d.button("Record").click();
    await d.close();
    fail();
    const heard = await d.toast("Your entry is kept");
    await d.pick("p_036");
    await d.loaded();
    check(say("closed while saving, a failure is still reported and the entry kept"), heard && (await d.amount().inputValue()) === "6");
  });

  await open(MOBILE, async (page, d) => {
    await d.visit("p_037");
    await d.button("Edit").click();
    await d.sheet.getByLabel("Name").fill("My name");
    await other.edit("p_037", { reorderPoint: 77, name: "Their name" });
    await d.button("Save changes").click();
    await d.alert("changed").waitFor();
    await d.choose("Review");
    await d.button("Review").waitFor({ state: "hidden" });
    check(say("and says which of them it would replace"), await settles(d.alert("Name is now Their name").waitFor({ timeout: 3000 })));
    check(say("Review takes in others' changes and keeps the user's"), (await d.sheet.getByLabel("Name").inputValue()) === "My name" && (await d.sheet.getByLabel("Reorder point").inputValue()) === "77");
    await d.choose("Replace with mine");
    check(say("and saving then succeeds"), (await d.toast("Saved My name")) && (await other.product("p_037")).product.name === "My name");
  });
}

/** An answer changes only the draft and form that sent it. */
async function overlapChecks(open, other, check) {
  const say = (text) => `stockroom overlap: ${text}`;
  for (const fail of [false, true]) {
    const how = fail ? "failing" : "succeeding";
    await open(DESKTOP, async (page, d) => {
      const name = d.sheet.getByLabel("Name");
      const id = fail ? "p_042" : "p_043";
      await d.visit(id);
      const before = await d.title();
      await d.button("Edit").click();
      await name.fill("FIRST");
      const slow = await hold(page, `/products/${id}`, "PATCH", { fail });
      await d.button("Save changes").click();
      await slow.started;
      await d.button("Cancel").click();
      await d.button("Edit").click();
      await name.fill("SECOND");
      await slow.release();
      await d.toast(fail ? "No answer for FIRST" : "Saved FIRST before you cancelled");
      await settled(page);
      check(say(`a cancelled edit ${how} late leaves the next one alone`), (await name.inputValue()) === "SECOND" && (await d.button("Saving…").count()) === 0);
      check(say(`and the server has what the page said (${how})`), (await other.product(id)).product.name === (fail ? before : "FIRST"));
      await d.button("Cancel").click();
      await d.close();
      await d.pick(id);
      await d.loaded();
      check(say(`and once cancelled, nothing comes back (${how})`), (await d.button("Edit").count()) === 1 && (await d.note("Kept").count()) === 0);
    });

    await open(DESKTOP, async (page, d) => {
      await d.visit();
      const add = () => page.getByRole("button", { name: "Add product" }).first().click();
      const name = d.sheet.getByLabel("Name");
      const sku = `ONE-${how.toUpperCase()}`;
      await add();
      for (const [label, text] of [["Name", "One"], ["SKU", sku], ["Unit cost (KWD)", "1.10"], ["Reorder point", "2"]]) await d.sheet.getByLabel(label).fill(text);
      const slow = await hold(page, "/products", "POST", { fail });
      await d.button("Add product").click();
      await slow.started;
      await d.button("Cancel").click();
      await d.sheet.waitFor({ state: "hidden" });
      await add();
      await name.fill("Two");
      await slow.release();
      await d.toast(fail ? "No answer for One" : "Added One before you cancelled");
      await settled(page);
      check(say(`a cancelled product ${how} late leaves the next form open, as typed`), (await name.count()) === 1 && (await name.inputValue()) === "Two");
      check(say(`and is on the server only if it said so (${how})`), (await other.data()).products.filter((p) => p.sku === sku).length === (fail ? 0 : 1));
      if (fail) check(say("one that may have been added stays in view"), (await d.note("No answer came for One").count()) === 1);
    });
  }

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("__manage");
    const [office] = (await other.data()).categories.filter((c) => c.name === "Office");
    await d.button("Rename Office").click();
    await d.sheet.getByLabel("New name for Office").fill("Offices");
    let slow = await hold(page, `/categories/${office.id}`, "PATCH");
    await d.button("Save").click();
    await slow.started;
    const fresh = d.sheet.getByLabel("New category");
    await fresh.focus();
    await page.keyboard.type("Gard");
    await slow.release();
    await d.toast("Renamed to Offices");
    await d.button("Rename Offices").waitFor();
    await page.keyboard.type("en tools");
    check(say("a slow rename leaves focus, and typing, where they are"), (await fresh.inputValue()) === "Garden tools", await fresh.inputValue());

    await d.choose("Rename Offices");
    await d.sheet.getByLabel("New name for Offices").fill("Bureaus");
    slow = await hold(page, `/categories/${office.id}`, "PATCH");
    await d.button("Save").click();
    await slow.started;
    await d.button("Cancel").click();
    await d.choose("Rename Offices"); // where Cancel was
    await d.sheet.getByLabel("New name for Offices").fill("Desks");
    await slow.release();
    await d.toast("Renamed to Bureaus before you cancelled");
    await settled(page);
    const typed = d.sheet.getByLabel(/^New name for/);
    check(say("a name typed during an earlier rename stays"), (await typed.count()) === 1 && (await typed.inputValue()) === "Desks");

    slow = await hold(page, "/categories", "POST");
    await d.button("Add").click();
    await slow.started;
    await typed.focus();
    await slow.release();
    await d.toast("Added Garden tools");
    await settled(page);
    check(say("a slow Add leaves focus where it is"), await d.focusBecomes("New name for Bureaus"), await d.active());
  });
}

/** Unsaved input and who is signed in. */
async function signOutChecks(open, other, check) {
  const say = (text) => `stockroom sign-out: ${text}`;
  const stored = (page) => page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.includes(":draft:")).length);
  await open(DESKTOP, async (page, d) => {
    const cookies = await page.context().cookies();
    const signIn = () => page.context().addCookies(cookies);
    await d.visit("p_044");
    await d.amount().fill("31");
    await d.sheet.getByLabel("Note").fill("SECRET-PO");
    await page.context().clearCookies();
    await d.button("Record").click();
    await d.alert("signed out").waitFor();
    await d.sheet.getByRole("link", { name: "Sign in" }).click();
    await page.waitForURL(/\/login/);
    await page.getByLabel("Password", { exact: true }).waitFor();
    const shown = await page.evaluate(() => document.documentElement.outerHTML + [...document.querySelectorAll("input")].map((i) => i.value).join());
    check(say("after a session expires, the sign-in page shows nothing that was typed"), !shown.includes("SECRET-PO"));
    await signIn();
    await d.visit("p_044");
    check(say("and it is back once signed in"), (await d.amount().inputValue()) === "31" && (await d.sheet.getByLabel("Note").inputValue()) === "SECRET-PO");

    // A second tab with its own input, and one that is only opened again later.
    const second = await page.context().newPage();
    const e = driver(second, new URL(page.url()).origin);
    await e.visit("p_045");
    await e.amount().fill("8");
    await d.close();
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL(/\/login/);
    check(say("signing out clears it"), (await stored(page)) === 0, `${await stored(page)} left`);
    check(say("in other tabs too"), (await settles(second.waitForFunction(() => !Object.keys(sessionStorage).some((k) => k.includes(":draft:")), null, { timeout: 3000 }))) && (await e.amount().inputValue()) === "");
    await signIn();
    await d.visit("p_044");
    check(say("and it isn't back for the next person"), (await d.amount().inputValue()) === "" && (await d.sheet.getByLabel("Note").inputValue()) === "");
    await d.amount().fill("6");
    await page.reload();
    await d.loaded();
    check(say("input typed after signing in again is kept as before"), (await d.amount().inputValue()) === "6");
    await second.close();
  });

  // Wherever each tab is when someone signs out, nothing typed before is there after.
  const again = (page) => page.locator('a[href*="/prototypes/stockroom"]').first().click();
  const shown = async (page, d) => {
    await d.pick("p_044");
    await d.loaded();
    return [await d.amount().inputValue(), await d.sheet.getByLabel("Note").inputValue()].join();
  };
  const signOutIn = async (page) => {
    const o = await page.context().newPage();
    await o.goto(new URL("/", page.url()).href);
    await o.getByRole("button", { name: "Sign out" }).click();
    await o.waitForURL(/\/login/);
    return o;
  };
  for (const [where, leave] of [
    ["in the gallery", (page) => page.getByRole("navigation", { name: "Trail" }).getByRole("link", { name: "Gallery" }).click()],
    ["on How it works", (page) => page.locator('header a[href*="/how-it-works/"]').first().click()],
    ["on a page that never loaded Stockroom", async (page) => {
      await page.goto(new URL("/", page.url()).href);
    }],
  ]) {
    await open(DESKTOP, async (page, d) => {
      const cookies = await page.context().cookies();
      await d.visit();
      await d.pick("p_044");
      await d.amount().fill("31");
      await d.sheet.getByLabel("Note").fill("SECRET-PO");
      await d.close();
      await leave(page);
      await page.waitForURL((u) => !u.pathname.startsWith("/prototypes/"));
      await page.evaluate(() => (window.__same = true));
      const o = await signOutIn(page);
      await page.context().addCookies(cookies);
      await again(page);
      await page.waitForURL(/prototypes\/stockroom/);
      const seen = await shown(page, d);
      const same = await page.evaluate(() => window.__same === true);
      check(say(`a tab ${where} forgets too, and doesn't need a reload`), same && seen === ",", `${seen}, same page: ${same}`);
      await d.amount().fill("6");
      await page.reload();
      await d.loaded();
      check(say(`and keeps what the next person types (${where})`), (await d.amount().inputValue()) === "6");
      await o.close();
    });
  }

  await open(DESKTOP, async (page, d) => {
    const context = page.context();
    const cookies = await context.cookies();
    const second = await context.newPage();
    const e = driver(second, new URL((await d.visit("p_044"), page.url())).origin);
    await d.amount().fill("31");
    await e.visit("p_044");
    await e.sheet.getByLabel("Note").fill("SECRET-PO");
    await context.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.reload();
    await second.reload();
    await page.getByRole("button", { name: "Sign out" }).evaluate((el) => el.closest("form").requestSubmit());
    await page.waitForURL(/\/login/);
    const html = await page.content();
    await context.unroute("**/_next/static/**/*.js");
    await context.addCookies(cookies);
    for (const [tab, t] of [["this tab", d], ["another", e]]) {
      await t.visit("p_044");
      check(say(`signing out before scripts have loaded clears ${tab}`), (await t.amount().inputValue()) === "" && (await t.sheet.getByLabel("Note").inputValue()) === "" && !html.includes("SECRET-PO"));
    }
  });

  await open(DESKTOP, async (page, d) => {
    const cookies = await page.context().cookies();
    await d.visit("p_044");
    await d.sheet.getByLabel("Note").fill("SECRET");
    await page.evaluate(() => {
      document.querySelector('form[action="/api/auth/logout"]').requestSubmit();
      const note = [...document.querySelectorAll('[role="dialog"] input')].find((i) => i.value === "SECRET");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(note, "SECRET-PO");
      note.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.waitForURL(/\/login/);
    await page.getByLabel("Password", { exact: true }).waitFor();
    await page.context().addCookies(cookies);
    await d.visit("p_044");
    check(say("what is typed while leaving is cleared too"), (await d.sheet.getByLabel("Note").inputValue()) === "");
  });

  await open(DESKTOP, async (page, d) => {
    const cookies = await page.context().cookies();
    await d.visit("p_044");
    await d.amount().fill("31");
    // Not told by any event: the form still shows the old text when a key is pressed in it.
    await page.evaluate(() => (document.cookie = "trail_signed_out=another; path=/"));
    await d.sheet.getByLabel("Note").evaluate((note) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(note, "x");
      note.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await settled(page);
    check(say("a key pressed in a form that hasn't noticed yet doesn't bring it back"), (await d.amount().inputValue()) === "" && (await stored(page)) === 0, await d.amount().inputValue());

    const slow = await hold(page, "/products/p_044/movements", "POST", { fail: true });
    await d.amount().fill("31");
    await d.button("Record").click();
    await slow.started;
    const o = await signOutIn(page);
    await page.context().addCookies(cookies);
    await settles(page.waitForFunction(() => !Object.keys(sessionStorage).some((k) => k.includes(":draft:")), null, { timeout: 3000 }));
    await slow.release();
    const toast = page.locator("[data-toast]", { hasText: "No answer for" });
    await toast.waitFor();
    check(say("an answer that comes after it doesn't bring it back, or say it is kept"), (await stored(page)) === 0 && (await d.amount().inputValue()) === "" && !(await toast.innerText()).includes("kept"), await toast.innerText());
    await o.close();
  });
}

/** Where focus is after each action, by keyboard alone. */
async function focusChecks(open, other, check) {
  const say = (text) => `stockroom focus: ${text}`;
  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await page.locator('main a[href*="product=p_041"]').filter({ visible: true }).first().focus();
    await page.keyboard.press("Enter");
    await d.loaded();
    await d.amount().focus();
    await page.keyboard.type("3");
    await d.button("Record").focus();
    await page.keyboard.press("Enter");
    await d.toast("Received 3");
    await d.button("Record").waitFor();
    check(say("recording leaves it on Record"), await d.focusBecomes("Record"), await d.active());
    await d.button("Edit").focus();
    await page.keyboard.press("Enter");
    check(say("Edit moves it to the first field"), await d.focusBecomes("Name"), await d.active());
    await d.button("Cancel").focus();
    await page.keyboard.press("Enter");
    check(say("Cancel returns it to Edit"), await d.focusBecomes("Edit"), await d.active());
    await page.keyboard.press("Enter");
    await d.focusBecomes("Name");
    await page.keyboard.press("End");
    await page.keyboard.type(" x");
    await page.keyboard.press("Enter");
    await d.toast("Saved");
    check(say("saving returns it to Edit"), await d.focusBecomes("Edit"), await d.active());
    await d.close();

    await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("__manage");
    await d.button("Rename Office").focus();
    await page.keyboard.press("Enter");
    check(say("Rename moves it to the name"), await d.focusBecomes("New name for Office"), await d.active());
    await d.button("Cancel").focus();
    await page.keyboard.press("Enter");
    check(say("cancelling a rename returns it to Rename"), await d.focusBecomes("Rename Office"), await d.active());
    await page.keyboard.press("Enter");
    await page.keyboard.press("End");
    await page.keyboard.type("s");
    await page.keyboard.press("Enter");
    check(say("saving a rename returns it to Rename"), (await d.toast("Renamed to Offices")) && (await d.focusBecomes("Rename Offices")), await d.active());
    await d.sheet.getByLabel("New category").focus();
    await page.keyboard.type("Garden");
    await page.keyboard.press("Enter");
    check(say("adding a category stays on its field"), (await d.toast("Added Garden")) && (await d.focusBecomes("New category")), await d.active());
  });
}

/** The toast covers no control, and the rest of what is shown matches the data. */
async function displayChecks(open, other, check) {
  const say = (text) => `stockroom display: ${text}`;
  for (const [size, viewport] of [["mobile", MOBILE], ["tall", { width: 375, height: 844 }], ["narrow", { width: 320, height: 640 }], ["landscape", { width: 740, height: 375 }], ["desktop", DESKTOP]]) {
    await open(viewport, async (page, d) => {
      const long = await other.add(`Extra long product name ${size} that goes on for quite a while, 500 mm`, `LONG-${size}`.toUpperCase());
      await d.visit(long.id);
      const press = async () => {
        await d.amount().fill("1");
        await d.button("Record").click({ timeout: 2000 });
        return d.toast("Received 1");
      };
      await press();
      // Where the toast used to cover it: Record at the sheet's bottom edge.
      await d.button("Record").evaluate((el) => el.scrollIntoView({ block: "end" }));
      const covered = await page.evaluate(() => {
        const t = document.querySelector("[data-toast]").getBoundingClientRect();
        const hits = [...document.querySelectorAll("[role=dialog] button, [role=dialog] input, [role=dialog] select")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top;
        });
        return { hits: hits.map((el) => el.textContent.trim() || el.tagName), fits: t.left >= 0 && t.right <= innerWidth && t.top >= 0 && t.bottom <= innerHeight };
      });
      check(say(`${size}: the toast is on screen and covers no control`), covered.hits.length === 0 && covered.fits, JSON.stringify(covered));
      const onTop = await d.button("Record").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
      check(say(`${size}: Record can be pressed again at once`), onTop && (await press()) && (await d.levelIs(12)));
    });
  }

  for (const [size, viewport] of [["mobile", MOBILE], ["narrow", { width: 320, height: 640 }], ["landscape", { width: 740, height: 375 }], ["desktop", DESKTOP]]) {
    await open(viewport, async (page, d) => {
      await d.visit();
      await page.getByRole("button", { name: "Reset demo data" }).click();
      await page.getByRole("button", { name: "Reset", exact: true }).click();
      await page.locator("[data-toast]").waitFor();
      const covered = await page.evaluate(() => {
        const t = document.querySelector("[data-toast]").getBoundingClientRect();
        const hits = [...document.querySelectorAll("header a, header button")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top;
        });
        return { hits: hits.map((el) => el.textContent.trim()), links: document.querySelectorAll("header a").length, fits: t.left >= 0 && t.right <= innerWidth && t.top >= 0 && t.bottom <= innerHeight };
      });
      check(say(`${size}: with no sheet open, the toast is clear of the page header`), covered.hits.length === 0 && covered.links > 0 && covered.fits, JSON.stringify(covered));
    });
  }

  await open(MOBILE, async (page, d) => {
    await d.visit("p_051");
    const { level } = (await other.product("p_051")).product;
    await other.ship("p_051", level - 1);
    await d.sheet.getByText("Shipped", { exact: true }).click();
    await d.amount("Quantity shipped").fill("2");
    await d.button("Record").click();
    check(say('after "Only 1 on hand" the sheet and the list show 1'), (await d.levelIs(1)) && (await d.amount("Quantity shipped").inputValue()) === "2" && (await settles(page.locator("main li").filter({ has: page.locator('a[href*="product=p_051"]') }).locator(".annotation").first().filter({ hasText: /^1\b/ }).waitFor())));
    await d.sheet.getByText("Received", { exact: true }).click();
    await d.amount().fill("1,000");
    await d.button("Record").click();
    check(say("1,000 is read as a thousand"), (await d.toast("Received 1,000")) && (await d.levelIs(1001)));
  });

  await open(MOBILE, async (page, d) => {
    const wide = await other.add("W".repeat(80), "WIDE-1");
    await d.visit(wide.id);
    const fits = await page.evaluate(() => {
      const title = document.querySelector("[role=dialog] h2");
      const range = document.createRange();
      range.selectNodeContents(title);
      const close = [...document.querySelectorAll("[role=dialog] button")].find((b) => b.textContent.trim() === "Close").getBoundingClientRect();
      return range.getBoundingClientRect().right <= close.left;
    });
    check(say("an unbroken name wraps clear of Close"), fits);
    await page.goto(`${page.url().split("?")[0]}?category=c_99`);
    const all = await settles(page.getByText(/^\d+ products$/).first().waitFor({ timeout: 5000 }));
    check(say("a category that doesn't exist shows every product, as its filter says"), all && (await page.getByRole("combobox", { name: "Category", exact: true }).inputValue()) === "");
  });

  await open(MOBILE, async (page, d) => {
    await d.visit("p_052");
    await page.route(`**${API}/products/p_052/movements`, (route) => route.fulfill({ status: 401, contentType: "application/json", body: "{}" }));
    await d.amount().fill("4");
    await d.button("Record").click();
    const href = await d.sheet.getByRole("link", { name: "Sign in" }).getAttribute("href");
    await d.visit("p_052");
    check(say("signed out while recording: signing in returns to the product, entry kept"), decodeURIComponent(href ?? "").endsWith("/prototypes/stockroom?product=p_052") && (await d.amount().inputValue()) === "4", href);
  });
}

/** API requests under way, by page. `networkidle` won't do: once reached, it returns at once. */
const underWay = new WeakMap();
function watchRequests(page) {
  const pending = new Set();
  underWay.set(page, pending);
  const over = (r) => pending.delete(r);
  page.on("request", (r) => r.url().includes(API) && pending.add(r));
  page.on("requestfinished", over);
  page.on("requestfailed", over);
}
/** Waits until no API request has been under way for a while, so what the server holds can be read. */
async function quiet(page) {
  for (let still = 0, tries = 0; still < 4; tries++) {
    if (tries > 150) throw new Error(`Requests still under way: ${[...underWay.get(page)].map((r) => r.url()).join(", ")}`);
    await page.waitForTimeout(100);
    still = underWay.get(page).size === 0 ? still + 1 : 0;
  }
}
/** Every write the page sends for `path`, as sent. */
function writes(page, path, method = "POST") {
  const sent = [];
  page.on("request", (r) => r.method() === method && r.url().endsWith(`${API}${path}`) && sent.push(r.postDataJSON()));
  return sent;
}

/** A count never undoes what someone else recorded after it was entered. */
async function countChecks(open, other, check) {
  const say = (text) => `stockroom count: ${text}`;
  const levelOf = async (id) => (await other.product(id)).product.level;
  const count = async (d, n) => {
    await d.sheet.getByText("Counted", { exact: true }).click();
    await d.amount("Counted level").fill(`${n}`);
  };
  const stale = (d) => d.alert("after you entered this count");

  const ways = {
    "a reload": async (page, d) => (await page.reload(), d.loaded()),
    "closing and reopening": async (page, d, id) => (await d.close(), await d.pick(id), d.loaded()),
    "a look at another product": async (page, d, id) => {
      await d.close();
      await d.pick("p_020");
      await d.loaded();
      await d.close();
      await d.pick(id);
      await d.loaded();
    },
    "closing with Back": async (page, d, id) => (await d.close("Back"), await d.pick(id), d.loaded()),
    "another page and Back": async (page, d) => (await page.goto(new URL("/", page.url()).href), await page.goBack(), d.loaded()),
    "another movement type meanwhile": async (page, d, id) => {
      await d.sheet.getByText("Received", { exact: true }).click();
      await d.close();
      await d.pick(id);
      await d.loaded();
      await d.sheet.getByText("Counted", { exact: true }).click();
    },
  };
  for (const [i, [how, go]] of Object.entries(ways).entries()) {
    const id = `p_0${11 + i}`;
    const viewport = i % 2 ? DESKTOP : MOBILE;
    await open(viewport, async (page, d) => {
      await other.receive(id, 50);
      const sent = writes(page, `/products/${id}/movements`);
      await d.visit();
      await d.pick(id);
      await d.loaded();
      const { level: start, version } = (await other.product(id)).product;
      await count(d, start - 1);
      await other.ship(id, 3);
      await go(page, d, id);
      const typed = await d.amount("Counted level").inputValue();
      await d.button("Record").click();
      await quiet(page);
      check(say(`after ${how}, someone's shipment isn't undone by a count entered before it`), typed === `${start - 1}` && (await levelOf(id)) === start - 3, `${start} − 3 → ${await levelOf(id)}, typed "${typed}"`);
      check(say(`after ${how}, the page says what changed`), await settles(stale(d).filter({ hasText: `was ${start.toLocaleString("en-GB")} and is now ${(start - 3).toLocaleString("en-GB")}` }).waitFor({ timeout: 3000 })));
      check(say(`after ${how}, the count never goes with a newer version by itself`), sent.every((s) => s.version === version), JSON.stringify(sent.map((s) => s.version)));
      if (i % 2) {
        await d.choose("Keep my count");
        await d.button("Record").click();
        await d.toast(`Counted ${(start - 1).toLocaleString("en-GB")}`);
        check(say(`after ${how}, kept on purpose, it is recorded once`), (await levelOf(id)) === start - 1 && sent.at(-1).version === version + 1, `${await levelOf(id)}`);
      } else {
        await d.choose("Count again");
        const empty = await d.amount("Counted level").inputValue();
        await d.amount("Counted level").fill(`${start - 4}`);
        await d.button("Record").click();
        await d.toast(`Counted ${(start - 4).toLocaleString("en-GB")}`);
        check(say(`after ${how}, counted again, the new count is recorded`), empty === "" && (await levelOf(id)) === start - 4, `${await levelOf(id)}`);
      }
    });
  }

  await open(DESKTOP, async (page, d) => {
    await other.receive("p_017", 50);
    await d.visit("p_017");
    const start = await levelOf("p_017");
    await count(d, start - 1);
    await other.ship("p_017", 3);
    await d.button("Record").click();
    await quiet(page);
    check(say("with the sheet left open, the count is refused and the new level shown"), (await levelOf("p_017")) === start - 3 && (await stale(d).count()) === 1 && (await d.level()) === start - 3);
    await other.ship("p_017", 2);
    await d.choose("Keep my count");
    await d.button("Record").click();
    await quiet(page);
    check(say("kept, but the stock moves again: refused again"), (await levelOf("p_017")) === start - 5 && (await stale(d).count()) === 1, `${await levelOf("p_017")}`);
    await d.amount("Counted level").focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
    await quiet(page);
    check(say("Enter, however often, never accepts it"), (await levelOf("p_017")) === start - 5);
  });

  for (const [arrive, id] of [[true, "p_018"], [false, "p_019"]]) {
    await open(DESKTOP, async (page, d) => {
      await other.receive(id, 50);
      await d.visit(id);
      const start = await levelOf(id);
      const sent = writes(page, `/products/${id}/movements`);
      await loseAnswers(page, `/products/${id}/movements`, { arrive });
      await count(d, start - 1);
      await d.button("Record").click();
      await d.alert("It may have been recorded").waitFor();
      await other.ship(id, 3);
      await page.reload();
      await d.loaded();
      await d.button("Record").click();
      await quiet(page);
      const same = sent[1]?.requestId === sent[0].requestId && sent[1]?.version === sent[0].version;
      if (arrive) check(say("one saved without an answer, then a shipment: the retry changes nothing"), same && (await d.alert("Already recorded: Counted").count()) === 1 && (await levelOf(id)) === start - 4, `${await levelOf(id)}`);
      else check(say("one that never arrived, then a shipment: the retry is refused and shown"), same && (await stale(d).count()) === 1 && (await levelOf(id)) === start - 3, `${await levelOf(id)}`);
      if (!arrive) return;
      await d.choose("Record another");
      await quiet(page);
      check(say("nor does Record another count over the shipment unasked"), (await levelOf(id)) === start - 4 && (await stale(d).count()) === 1, `${await levelOf(id)}`);
    });
  }

  await open(DESKTOP, async (page, d) => {
    await d.visit("p_021");
    await count(d, 5);
    await other.reset();
    await other.receive("p_021", 50);
    const start = await levelOf("p_021");
    await page.reload();
    await d.loaded();
    await d.choose("Use it here");
    await d.button("Record").click();
    await quiet(page);
    check(say("one from before a reset has to be confirmed against the new data"), (await levelOf("p_021")) === start && (await d.button("Keep my count").count()) === 1, `${start} → ${await levelOf("p_021")}`);
  });
}

/** An answer that can't be read says nothing: the change is saved once, under the id it began with. */
async function unreadableChecks(open, other, check) {
  const say = (text) => `stockroom unreadable: ${text}`;
  const html = (status) => async () => ({ status, contentType: "text/html", body: "<!DOCTYPE html><title>Error</title><h1>Something in between failed</h1>" });
  const kinds = {
    "a 408": html(408),
    "a 502 page": html(502),
    "a 404 page": html(404),
    "a 409 page": html(409),
    "a 401 page": html(401),
    "a 200 page": html(200),
    "a 400 in someone else's JSON": async () => ({ status: 400, contentType: "application/json", body: '{"message":"Bad request"}' }),
    "JSON cut off": async (response) => ({ status: response.status(), contentType: "application/json", body: (await response.text()).slice(0, -20) }),
    "an empty body": async (response) => ({ status: response.status(), contentType: "application/json", body: "" }),
    "JSON without the movement": async () => ({ status: 201, contentType: "application/json", body: '{"data":{}}' }),
  };
  /** The server gets the first `method` request for `path` and saves it; the page gets `kind`. */
  const garble = async (page, path, kind, method = "POST") => {
    let done = false;
    await page.route(`**${API}${path}`, async (route) => {
      if (done || route.request().method() !== method) return route.fallback();
      done = true;
      await route.fulfill(await kinds[kind](await route.fetch()));
    });
  };
  for (const [i, kind] of Object.keys(kinds).entries()) {
    const id = `p_0${22 + i}`;
    await open(i % 2 ? DESKTOP : MOBILE, async (page, d) => {
      await d.visit(id);
      const start = (await other.product(id)).product.level;
      const sent = writes(page, `/products/${id}/movements`);
      await garble(page, `/products/${id}/movements`, kind);
      await d.amount().fill("24");
      await d.button("Record").click();
      await quiet(page);
      const saved = (await other.product(id)).product.level === start + 24;
      if (i % 2) {
        await page.reload();
        await d.loaded();
      }
      const claims = await d.sheet.getByText(/not recorded/i).count();
      await d.button("Record").click();
      await quiet(page);
      const { level } = (await other.product(id)).product;
      check(say(`${kind}: the delivery goes again under its own id and counts once`), saved && level === start + 24 && sent.length === 2 && sent[0].requestId === sent[1].requestId, `${start} → ${level}, ids ${new Set(sent.map((s) => s.requestId)).size}`);
      check(say(`${kind}: the page never says it wasn't recorded, then says it was`), claims === 0 && (await d.alert("Already recorded: Received 24").count()) === 1);
    });
  }

  await open(MOBILE, async (page, d) => {
    await page.clock.install();
    await d.visit("p_033");
    const start = (await other.product("p_033")).product.level;
    const sent = writes(page, "/products/p_033/movements");
    let saved;
    const arrived = new Promise((r) => (saved = r));
    await page.route(`**${API}/products/p_033/movements`, async (route) => (sent.length > 1 ? route.fallback() : (await route.fetch(), saved())));
    await d.amount().fill("2");
    await d.button("Record").click();
    await arrived;
    await page.clock.runFor(16_000);
    await d.alert("took too long").waitFor();
    await d.button("Record").click();
    const told = await settles(d.alert("Already recorded: Received 2").waitFor({ timeout: 5000 }));
    check(say("a timeout: the delivery goes again under its own id and counts once"), told && sent[0].requestId === sent[1].requestId && (await other.product("p_033")).product.level === start + 2);
  });

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await page.getByRole("button", { name: "Add product" }).first().click();
    const added = writes(page, "/products");
    await garble(page, "/products", "JSON cut off");
    for (const [label, text] of [["Name", "Cut tape"], ["SKU", "CUT-1"], ["Unit cost (KWD)", "1.10"], ["Reorder point", "2"], ["Opening level", "8"]]) await d.sheet.getByLabel(label).fill(text);
    await d.button("Add product").click();
    await quiet(page);
    await d.button("Add product").click();
    await quiet(page);
    const same = (await other.data()).products.filter((p) => p.sku === "CUT-1");
    check(say("a new product is added once, under one id"), same.length === 1 && same[0].level === 8 && added.length === 2 && added[0].requestId === added[1].requestId && (await d.sheet.count()) === 0, `${added.length} sent`);

    await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("__manage");
    const made = writes(page, "/categories");
    await garble(page, "/categories", "a 408");
    await d.sheet.getByLabel("New category").fill("Garden");
    await d.button("Add").click();
    await quiet(page);
    await d.button("Add").click();
    await quiet(page);
    check(say("a new category is added once, under one id"), (await other.data()).categories.filter((c) => c.name === "Garden").length === 1 && made.length === 2 && made[0].requestId === made[1].requestId, `${made.length} sent`);

    const { id, version } = (await other.data()).categories.find((c) => c.name === "Office");
    const renamed = writes(page, `/categories/${id}`, "PATCH");
    await garble(page, `/categories/${id}`, "a 409 page", "PATCH");
    await d.button("Rename Office").click();
    await d.sheet.getByLabel("New name for Office").fill("Offices");
    await d.button("Save").click();
    await quiet(page);
    await d.close();
    await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("__manage");
    const claims = await d.sheet.getByText("It may have been saved").count();
    await d.button("Save").click();
    await quiet(page);
    const office = await other.category(id);
    check(say("a rename is made once, under one id, and stays in doubt until then"), claims === 1 && office.name === "Offices" && office.version === version + 1 && renamed.length === 2 && !!renamed[0].requestId && renamed[0].requestId === renamed[1].requestId, `${office.name} v${office.version}, ${renamed.length} sent`);
  });

  await open(DESKTOP, async (page, d) => {
    await d.visit("p_034");
    const { version } = (await other.product("p_034")).product;
    const sent = writes(page, "/products/p_034", "PATCH");
    await garble(page, "/products/p_034", "an empty body", "PATCH");
    await d.button("Edit").click();
    await d.sheet.getByLabel("Name").fill("Once");
    await d.button("Save changes").click();
    await quiet(page);
    await d.button("Save changes").click();
    await d.button("Edit").waitFor();
    const { product } = await other.product("p_034");
    check(say("an edit is made once, under one id"), product.name === "Once" && product.version === version + 1 && sent.length === 2 && !!sent[0].requestId && sent[0].requestId === sent[1].requestId, `${product.name} v${product.version}`);
    // Someone changes it between the lost answer and the retry.
    await garble(page, "/products/p_034", "a 502 page", "PATCH");
    await d.button("Edit").click();
    await d.sheet.getByLabel("Name").fill("Mine");
    await d.button("Save changes").click();
    await quiet(page);
    await other.edit("p_034", { name: "Theirs" });
    await d.button("Save changes").click();
    const told = await d.toast("Your change was saved, but someone has changed Theirs since");
    check(say("retried after someone else's change, an edit doesn't undo it, and the page says so"), told && (await other.product("p_034")).product.name === "Theirs", (await other.product("p_034")).product.name);
  });
}

/** Pressing Sign out proves nothing until it has worked. */
async function failedSignOutChecks(open, other, check) {
  const say = (text) => `stockroom failed sign-out: ${text}`;
  const levelOf = async (id) => (await other.product(id)).product.level;
  // Someone has signed out in this browser before, as on any shared computer.
  const before = async (page) => page.context().addCookies([{ name: "trail_signed_out", value: "earlier-sign-out", url: new URL(page.url()).origin }]);
  const failures = {
    "answered without leaving the page": { answer: (route) => route.fulfill({ status: 204 }), leaves: false },
    "that can't reach Trail": { answer: (route) => route.abort("failed"), leaves: true, reopen: true },
    "refused with an error page": { answer: (route) => route.fulfill({ status: 503, contentType: "text/html", body: "<h1>Closed</h1>" }), leaves: true },
  };
  for (const [i, [how, { answer, leaves, reopen }]] of Object.entries(failures).entries()) {
    const id = `p_0${35 + i}`;
    await open(DESKTOP, async (page, d) => {
      await d.visit();
      await before(page);
      await d.visit(id);
      const start = await levelOf(id);
      await page.route("**/api/auth/logout", answer);
      const sent = writes(page, `/products/${id}/movements`);
      const slow = await hold(page, `/products/${id}/movements`, "POST");
      await d.amount().fill("24");
      await d.button("Record").click();
      await slow.started;
      const tried = page.waitForRequest("**/api/auth/logout");
      await page.locator('form[action="/api/auth/logout"]').evaluate((form) => form.requestSubmit());
      await tried;
      await settled(page);
      const during = leaves ? 0 : await d.sheet.getByText(/not recorded/i).count();
      await slow.release();
      if (leaves) {
        // Playwright can't go Back from the browser's own error page: open the product again there.
        // It can come late, and would then interrupt the visit.
        if (reopen) {
          await page.waitForURL(/^chrome-error:/, { waitUntil: "commit" });
          await d.visit(id);
        } else await page.goBack();
        await d.loaded();
      }
      await quiet(page);
      const claims = during + (await d.sheet.getByText(/not recorded/i).count()) + (await page.locator("[data-toast]", { hasText: /not recorded/i }).count());
      check(say(`one ${how}: the delivery on its way is never called "not recorded"`), claims === 0 && (await levelOf(id)) === start + 24, `${claims} claims`);
      await d.button("Record").click();
      await quiet(page);
      check(say(`one ${how}: pressing Record again, it still counts once`), (await levelOf(id)) === start + 24 && new Set(sent.map((s) => s.requestId)).size === 1, `${start} → ${await levelOf(id)}, ${sent.length} sent`);
      if (leaves) check(say(`one ${how}: and the page then says it was recorded`), (await d.alert("Already recorded: Received 24").count()) === 1);
      else check(say(`one ${how}: the answer is taken as usual, and the form is empty`), (await d.amount().inputValue()) === "" && (await d.level()) === start + 24);
    });
  }

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await before(page);
    await d.visit("p_038");
    await page.route("**/api/auth/logout", (route) => route.fulfill({ status: 204 }));
    await d.sheet.getByLabel("Note").fill("PO-9");
    const tried = page.waitForRequest("**/api/auth/logout");
    await page.locator('form[action="/api/auth/logout"]').evaluate((form) => form.requestSubmit());
    await tried;
    await d.amount().fill("5");
    await settled(page);
    check(say("what is typed is kept, before it and after"), (await d.amount().inputValue()) === "5" && (await d.sheet.getByLabel("Note").inputValue()) === "PO-9");
  });

  await open(DESKTOP, async (page, d) => {
    const cookies = await page.context().cookies();
    await d.visit();
    await d.pick("p_039");
    await d.loaded();
    const start = await levelOf("p_039");
    await loseAnswers(page, "/products/p_039/movements");
    await d.amount().fill("24");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    // The sign-out worked, but its answer was lost too: the retry is turned away.
    const slow = await hold(page, "/products/p_039/movements", "POST");
    await page.context().clearCookies();
    await d.button("Record").click();
    await slow.started;
    await d.close();
    await slow.release();
    await page.locator("[data-toast]").waitFor();
    const said = await page.locator("[data-toast]").innerText();
    check(say("a retry turned away as signed out leaves the first in doubt"), !/not recorded/i.test(said) && /No answer for/.test(said), said);
    await page.context().addCookies(cookies);
    await d.visit("p_039");
    await d.button("Record").click();
    await quiet(page);
    check(say("and signed in again, it counts once"), (await levelOf("p_039")) === start + 24 && (await d.alert("Already recorded").count()) === 1, `${start} → ${await levelOf("p_039")}`);
  });
}

/** An edit or a rename the user was told was refused is never made by a late copy of it. */
async function refusedEditChecks(open, other, check) {
  const say = (text) => `stockroom refused edit: ${text}`;
  await open(DESKTOP, async (page, d) => {
    const sku = async (id) => (await other.product(id)).product.sku;
    const [mine, taken] = [await sku("p_040"), await sku("p_041")];
    const sent = writes(page, "/products/p_040", "PATCH");
    await d.visit("p_040");
    await loseAnswers(page, "/products/p_040", { method: "PATCH", arrive: false });
    await d.button("Edit").click();
    await d.sheet.getByLabel("SKU").fill(taken);
    await d.button("Save changes").click();
    await d.alert("It may have been saved").waitFor();
    await d.button("Save changes").click();
    await d.sheet.getByText("SKU is already used by").waitFor();
    await other.edit("p_041", { sku: "FREED-1" });
    const late = await other.patch("/products/p_040", sent[0]);
    check(say("a SKU refused as taken isn't set once it is free, when the first copy arrives"), late.status === 409 && (await sku("p_040")) === mine, `${late.status}, ${await sku("p_040")}`);
    await d.button("Save changes").click();
    await d.button("Edit").waitFor();
    check(say("saved again on purpose, it is, as a new request"), (await sku("p_040")) === taken && !!sent.at(-1).requestId && sent.at(-1).requestId !== sent[0].requestId, await sku("p_040"));
    await other.edit("p_040", { sku: "LATER-1" });
    for (const body of sent) await other.patch("/products/p_040", body);
    check(say("and no copy of any of them changes the product after that"), (await sku("p_040")) === "LATER-1", await sku("p_040"));
  });

  await open(DESKTOP, async (page, d) => {
    const { categories } = await other.data();
    const [safety, tools] = ["Safety", "Tools"].map((name) => categories.find((c) => c.name === name).id);
    const name = async () => (await other.category(safety)).name;
    const sent = writes(page, `/categories/${safety}`, "PATCH");
    await d.visit();
    await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("__manage");
    await loseAnswers(page, `/categories/${safety}`, { method: "PATCH", arrive: false });
    await d.button("Rename Safety").click();
    await d.sheet.getByLabel("New name for Safety").fill("Tools");
    await d.button("Save").click();
    await d.sheet.getByText("It may have been saved").waitFor();
    await d.button("Save").click();
    await d.sheet.getByText("already exists").waitFor();
    await other.rename(tools, "Hardware");
    const late = await other.patch(`/categories/${safety}`, sent[0]);
    check(say("a name refused as taken isn't given once it is free, when the first copy arrives"), late.status === 409 && (await name()) === "Safety", `${late.status}, ${await name()}`);
    await d.button("Save").click();
    await d.toast("Renamed to Tools");
    check(say("saved again on purpose, it is, as a new request (category)"), (await name()) === "Tools" && !!sent.at(-1).requestId && sent.at(-1).requestId !== sent[0].requestId, await name());
    await other.rename(safety, "Protection");
    for (const body of sent) await other.patch(`/categories/${safety}`, body);
    check(say("and no copy of any of them renames it after that"), (await name()) === "Protection", await name());
  });

  await open(DESKTOP, async (page, d) => {
    // Lost, then corrected: the first never lands, whether the correction is saved or refused.
    const get = async (id) => (await other.product(id)).product;
    const { sku, name } = await get("p_042");
    const taken = (await get("p_043")).sku;
    const sent = writes(page, "/products/p_042", "PATCH");
    await d.visit("p_042");
    await loseAnswers(page, "/products/p_042", { method: "PATCH", arrive: false });
    await d.button("Edit").click();
    await d.sheet.getByLabel("Name").fill("First try");
    await d.button("Save changes").click();
    await d.alert("It may have been saved").waitFor();
    await d.sheet.getByLabel("Name").fill("Second try");
    await d.sheet.getByLabel("SKU").fill(taken);
    await d.button("Save changes").click();
    await d.sheet.getByText("SKU is already used by").waitFor();
    await other.patch("/products/p_042", sent[0]);
    const after = await get("p_042");
    check(say("an edit corrected since isn't made by its late copy"), after.name === name && after.sku === sku && sent.length === 2, `${after.name}, ${after.sku}`);
    await d.sheet.getByLabel("SKU").fill(sku);
    await d.button("Save changes").click();
    await d.button("Edit").waitFor();
    check(say("and the corrected one is saved"), (await get("p_042")).name === "Second try" && new Set(sent.map((s) => s.requestId)).size === 3);
  });
}

/** Pressing and typing at the wrong moment changes nothing that was sent. */
async function pressChecks(open, other, check) {
  const say = (text) => `stockroom pressing: ${text}`;
  const levelOf = async (id) => (await other.product(id)).product.level;
  await open(DESKTOP, async (page, d) => {
    await d.visit("p_044");
    const start = await levelOf("p_044");
    const sent = writes(page, "/products/p_044/movements");
    const slow = await hold(page, "/products/p_044/movements", "POST");
    await d.amount().fill("6");
    await d.button("Record").click();
    await slow.started;
    for (const field of [d.amount(), d.sheet.getByLabel("Note")]) {
      await field.focus();
      await page.keyboard.type("99");
    }
    await d.sheet.getByText("Shipped", { exact: true }).click();
    await d.sheet.getByLabel("Reason").selectOption("customer-return").catch(() => {});
    const during = [await d.amount().inputValue(), await d.sheet.getByLabel("Note").inputValue(), await d.sheet.getByLabel("Reason").inputValue(), await d.sheet.getByRole("radio", { name: "Received" }).isChecked()].join();
    await page.keyboard.press("Enter");
    await slow.release();
    await d.toast("Received 6");
    await quiet(page);
    check(say("typing and changing the movement type or reason while saving changes nothing"), during === "6,,delivery,true", during);
    const [latest] = (await other.product("p_044")).movements;
    check(say("and what is recorded is what was sent, once"), sent.length === 1 && (await levelOf("p_044")) === start + 6 && latest.type === "received" && latest.reason === "delivery" && latest.note === undefined);
    await d.sheet.getByText("Shipped", { exact: true }).click();
    await d.amount("Quantity shipped").fill("2");
    await d.button("Record").click();
    await d.toast("Shipped 2");
    check(say("and both work again after it"), (await levelOf("p_044")) === start + 4);
  });

  for (const viewport of [MOBILE, DESKTOP]) {
    const id = viewport === MOBILE ? "p_045" : "p_046";
    const size = viewport === MOBILE ? "phone" : "desktop";
    await open(viewport, async (page, d) => {
      await d.visit(id);
      const start = await levelOf(id);
      const sent = writes(page, `/products/${id}/movements`);
      await loseAnswers(page, `/products/${id}/movements`);
      await d.amount().fill("7");
      await d.button("Record").click();
      await d.alert("It may have been recorded").waitFor();
      await d.button("Record").click();
      await d.alert("Already recorded: Received 7").waitFor();
      await d.button("Record").click();
      await d.amount().focus();
      for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
      await quiet(page);
      check(say(`Record, or Enter, while "Already recorded" shows records nothing more (${size})`), sent.length === 2 && (await levelOf(id)) === start + 7 && (await d.alert("Already recorded").count()) === 1, `${sent.length} sent, ${start} → ${await levelOf(id)}`);
      await d.choose("Record another");
      await d.toast("Received 7");
      check(say(`and its own button still does (${size})`), (await levelOf(id)) === start + 14);
    });
  }

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await page.getByRole("button", { name: "Add product" }).first().click();
    const sent = writes(page, "/products");
    await loseAnswers(page, "/products");
    for (const [label, text] of [["Name", "Twice"], ["SKU", "TWC-1"], ["Unit cost (KWD)", "1.10"], ["Reorder point", "2"]]) await d.sheet.getByLabel(label).fill(text);
    await d.button("Add product").click();
    await d.alert("It may have been saved").waitFor();
    await d.sheet.getByLabel("SKU").fill("TWC-2");
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Enter");
      await quiet(page);
    }
    const added = (await other.data()).products.filter((p) => p.sku.startsWith("TWC-")).map((p) => p.sku);
    check(say("Enter, however often, doesn't add a second product once the first is known to be added"), added.join() === "TWC-1" && sent.length === 2 && (await d.button("Add this too").count()) === 1, added.join());
  });

  for (const [i, [how, press]] of Object.entries(PRESSES).entries()) {
    const viewport = i % 2 ? MOBILE : DESKTOP;
    await open(viewport, async (page, d) => {
      const id = `p_05${i}`;
      const start = await levelOf(id);
      await d.visit(id);
      await d.sheet.getByText("Counted", { exact: true }).click();
      await d.amount("Counted level").fill("40");
      await other.receive(id, 3);
      await d.button("Record").click();
      await d.button("Keep my count").waitFor();
      await press(page, d.button("Keep my count"));
      await quiet(page);
      check(say(`${how} on Keep my count confirms it, but records nothing by itself`), (await levelOf(id)) === start + 3 && (await d.amount("Counted level").inputValue()) === "40", `${start + 3} → ${await levelOf(id)}`);
      await d.button("Record").click();
      await d.toast("Counted 40");
      check(say(`Record then does (${how})`), (await levelOf(id)) === 40);
    });
  }

  await open(DESKTOP, async (page, d) => {
    await d.visit("p_048");
    await d.amount().fill("8");
    await other.reset();
    const start = await levelOf("p_048");
    await page.reload();
    await d.loaded();
    await PRESSES["Enter again and again"](page, d.button("Use it here"));
    await quiet(page);
    check(say("nor does Enter again and again on Use it here"), (await levelOf("p_048")) === start && (await d.amount().inputValue()) === "8", `${start} → ${await levelOf("p_048")}`);
  });

  await open(MOBILE, async (page, d) => {
    await d.visit("p_047");
    const start = await levelOf("p_047");
    await d.amount().fill("12");
    await d.sheet.getByLabel("Note").fill("PO-12");
    await page.locator('a[href="/"]').first().evaluate((a) => a.click());
    await page.waitForURL((u) => u.pathname === "/");
    await page.goBack();
    await d.loaded();
    check(say("Back from another page restores what was typed"), (await d.amount().inputValue()) === "12" && (await d.sheet.getByLabel("Note").inputValue()) === "PO-12");
    await loseAnswers(page, "/products/p_047/movements");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await page.goto(new URL("/how-it-works/stockroom", page.url()).href);
    await page.goBack();
    await d.loaded();
    await d.button("Record").click();
    await quiet(page);
    check(say("and an entry without an answer, which still counts once"), (await levelOf("p_047")) === start + 12 && (await d.alert("Already recorded: Received 12").count()) === 1, `${start} → ${await levelOf("p_047")}`);
  });
}

/**
 * Ways to press a button more than once without meaning to. After the first
 * press the keys go wherever focus is by then, as they do for a person.
 */
const PRESSES = {
  "Enter twice at once": async (page, button) => {
    await button.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
  },
  "Enter again and again": async (page, button) => {
    await button.focus();
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("Enter");
      await page.waitForTimeout(120);
    }
  },
  "Enter held down": async (page, button) => {
    await button.focus();
    for (let i = 0; i < 20; i++) {
      await page.keyboard.down("Enter"); // repeats after the first
      await page.waitForTimeout(30);
    }
    await page.keyboard.up("Enter");
  },
  "a double click": async (page, button) => {
    await button.waitFor();
    await pause(page); // the first of the two is meant
    await button.dblclick();
  },
};
/** What has focus, if pressing Enter there would do something. */
/** In the open sheet, but on nothing that Enter would press or send. */
const focusRests = (page) => settles(page.waitForFunction(() => document.activeElement?.closest("[role=dialog]") && !document.activeElement.matches("button, a, input, select, [role=dialog]"), null, { timeout: 3000 }));
const actionInFocus = (page) => page.evaluate(() => (document.activeElement?.matches("button, a, input, select") ? document.activeElement.outerHTML.slice(0, 120) : ""));

/** After "Already recorded", the next entry is of the kind the user had chosen. */
async function sameKindChecks(open, other, check) {
  const say = (text) => `stockroom same kind: ${text}`;
  const product = async (id) => (await other.product(id)).product;
  const KINDS = [
    { kind: "Counted", label: "Counted level", after: () => 6, type: "adjusted", reason: "stocktake" },
    { kind: "Shipped", label: "Quantity shipped", after: (level) => level - 6, type: "shipped", reason: "internal-use", choose: true },
    { kind: "Adjusted", label: "Quantity", after: (level) => level + 6, type: "adjusted", reason: "correction", choose: true, add: true },
    { kind: "Received", label: "Quantity received", after: (level) => level + 6, type: "received", reason: "customer-return", choose: true },
  ];
  for (const [i, { kind, label, after, type, reason, choose, add }] of KINDS.entries()) {
    for (const how of ["Done", "Discard it", "Clear"]) {
      const mouse = (i + how.length) % 2 === 0;
      const id = `p_0${11 + i * 3 + ["Done", "Discard it", "Clear"].indexOf(how)}`;
      const name = `${kind}, then ${how} ${mouse ? "by mouse" : "by keyboard"}`;
      await open(mouse ? MOBILE : DESKTOP, async (page, d) => {
        await other.receive(id, 50);
        await d.visit(id);
        await d.sheet.getByText(kind, { exact: true }).first().click();
        if (choose) await d.sheet.getByLabel("Reason").selectOption(reason);
        if (add) await d.sheet.getByLabel("Direction").selectOption("add");
        await d.amount(label).fill("5");
        if (how === "Clear") {
          await d.close();
          await d.visit(id);
        } else {
          await loseAnswers(page, `/products/${id}/movements`);
          await d.button("Record").click();
          await d.alert("It may have been recorded").waitFor();
          if (how === "Discard it") await d.sheet.getByLabel("Note").fill("other");
          await d.button("Record").click();
          await d.alert("Already recorded").waitFor();
        }
        const before = (await product(id)).level;
        await quiet(page);
        if (mouse) await d.button(how).click();
        else {
          await d.button(how).focus();
          await page.keyboard.press("Enter");
        }
        const selected = await d.sheet.getByRole("radio", { name: kind, exact: true }).isChecked();
        await page.keyboard.type("6");
        await page.keyboard.press("Enter");
        await quiet(page);
        const [latest] = (await other.product(id)).movements;
        const level = (await product(id)).level;
        check(say(`${name}: 6 is recorded as what was chosen`), level === after(before) && latest.type === type && latest.reason === reason, `${before} → ${level}, expected ${after(before)}; ${latest.type}, ${latest.reason}`);
        check(say(`${name}: and stays chosen on the page`), selected);
      });
    }
  }
}

/** A colleague's change is replaced only by a press of the button that says so. */
async function reviewChecks(open, other, check) {
  const say = (text) => `stockroom review: ${text}`;
  const get = async (id) => (await other.product(id)).product;
  /** An edit of mine, refused because a colleague changed the product. */
  const conflict = async (page, d, id, theirs) => {
    await d.visit(id);
    await d.button("Edit").click();
    await d.sheet.getByLabel("Name").fill("Mine");
    await other.edit(id, theirs);
    await d.button("Save changes").click();
    await d.button("Review").waitFor();
    await pause(page); // Review came up next to where Save was pressed
    return writes(page, `/products/${id}`, "PATCH");
  };

  for (const [i, [how, press]] of Object.entries(PRESSES).entries()) {
    const viewport = i % 2 ? MOBILE : DESKTOP;
    await open(viewport, async (page, d) => {
      const id = `p_00${i + 1}`;
      const sent = await conflict(page, d, id, { name: "Theirs", reorderPoint: 44 });
      await press(page, d.button("Review"));
      await d.alert("Name is now Theirs").waitFor();
      await quiet(page);
      const { name, reorderPoint, version } = await get(id);
      const inView = await d.sheet.evaluate((sheet) => {
        const buttons = [...sheet.querySelectorAll("[role=alert] button")].map((b) => b.getBoundingClientRect());
        return buttons.length === 2 && buttons.every((r) => r.bottom <= innerHeight && document.elementFromPoint(r.x + r.width / 2, r.bottom - 2)?.closest("button"));
      });
      check(say(`the choice is in view, buttons included (${how})`), inView);
      check(say(`${how} on Review saves nothing`), name === "Theirs" && reorderPoint === 44 && sent.length === 0, `${name}, v${version}, ${sent.length} sent`);
      check(say(`and focus isn't on anything Enter would press (${how})`), (await actionInFocus(page)) === "", await actionInFocus(page));
      await d.sheet.getByLabel("Name").focus();
      for (let n = 0; n < 3; n++) await page.keyboard.press("Enter");
      await d.button("Save changes").click();
      await quiet(page);
      check(say(`nor does Enter in a field, or Save changes, until the user has chosen (${how})`), (await get(id)).name === "Theirs" && (await d.sheet.getByLabel("Name").inputValue()) === "Mine" && sent.length === 0, `${(await get(id)).name}, ${sent.length} sent`);
      if (i % 2) {
        await pause(page);
        await d.button("Replace with mine").dblclick();
        await d.toast("Saved Mine");
        await quiet(page);
        const saved = await get(id);
        check(say(`Replace with mine saves it, once, and keeps their other change (${how})`), saved.name === "Mine" && saved.reorderPoint === 44 && saved.version === version + 1 && sent.length === 1, `${saved.name}, ${saved.reorderPoint}, ${sent.length} sent`);
      } else {
        await press(page, d.button("Use theirs"));
        await quiet(page);
        check(say(`Use theirs shows theirs and saves nothing (${how})`), (await d.sheet.getByLabel("Name").inputValue()) === "Theirs" && (await get(id)).version === version && sent.length === 0 && (await d.alert("Name is now").count()) === 0 && (await d.alert("None of your changes are left").count()) === 1);
      }
    });
  }

  await open(DESKTOP, async (page, d) => {
    const sent = await conflict(page, d, "p_005", { name: "Theirs" });
    await d.choose("Review");
    await d.alert("Name is now Theirs").waitFor();
    await d.close();
    await page.reload();
    await d.visit("p_005");
    await d.sheet.getByLabel("Name").focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
    await quiet(page);
    check(say("closed and reloaded before choosing, the question is still there and nothing is saved"), (await get("p_005")).name === "Theirs" && (await d.alert("Name is now Theirs").count()) === 1 && (await d.sheet.getByLabel("Name").inputValue()) === "Mine" && sent.length === 0, `${(await get("p_005")).name}, ${sent.length} sent`);
    await other.edit("p_005", { name: "Theirs again" });
    await d.choose("Replace with mine");
    await quiet(page);
    check(say("their name changed again since: asked again, not replaced"), (await get("p_005")).name === "Theirs again" && (await d.button("Review").count()) === 1, (await get("p_005")).name);
  });

  await open(DESKTOP, async (page, d) => {
    // Changes to different fields: nothing to choose, but Review still only reviews.
    const sent = await conflict(page, d, "p_006", { reorderPoint: 55 });
    await PRESSES["Enter again and again"](page, d.button("Review"));
    await quiet(page);
    const { name, reorderPoint } = await get("p_006");
    check(say("with nothing in common, repeated Enter on Review doesn't save either"), name !== "Mine" && reorderPoint === 55 && sent.length === 0, `${name}, ${sent.length} sent`);
    check(say("and the page shows both changes"), (await d.sheet.getByLabel("Name").inputValue()) === "Mine" && (await d.sheet.getByLabel("Reorder point").inputValue()) === "55");
    await d.button("Save changes").click();
    await d.toast("Saved Mine");
    check(say("Save changes then saves it"), (await get("p_006")).name === "Mine" && (await get("p_006")).reorderPoint === 55 && sent.length === 1);
  });

  await open(DESKTOP, async (page, d) => {
    // The first Enter is still being answered when the others come.
    const sent = await conflict(page, d, "p_007", { name: "Theirs" });
    const slow = await hold(page, "/products/p_007", "GET");
    await d.button("Review").focus();
    await page.keyboard.press("Enter");
    await slow.started;
    for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
    await slow.release();
    await d.alert("Name is now Theirs").waitFor();
    for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
    await quiet(page);
    check(say("on a slow connection, Enter during and after the load saves nothing"), (await get("p_007")).name === "Theirs" && sent.length === 0, `${(await get("p_007")).name}, ${sent.length} sent`);
  });
}

/** Repeated presses make one category, one rename, and never replace a colleague's name. */
async function categoryPressChecks(open, other, check) {
  const say = (text) => `stockroom categories: ${text}`;
  const names = async (start) => (await other.data()).categories.map((c) => c.name).filter((n) => n.startsWith(start)).sort().join();

  for (const [i, [how, press]] of Object.entries(PRESSES).entries()) {
    const viewport = i % 2 ? DESKTOP : MOBILE;
    const [first, second] = [`Yard${i}`, `Yard${i} two`];
    await open(viewport, async (page, d) => {
      await d.manage();
      const box = d.sheet.getByLabel("New category");
      const sent = writes(page, "/categories");
      await loseAnswers(page, "/categories");
      await box.fill(first);
      await box.press("Enter");
      await d.sheet.getByText("It may have been added").waitFor();
      await box.fill(second);
      await press(page, d.button("Add"));
      await quiet(page);
      await page.keyboard.press("Enter");
      await quiet(page);
      check(say(`${how} on Add, after an unanswered one was added, doesn't add a second`), (await names(`Yard${i}`)) === first && sent.length === 2, `${await names(`Yard${i}`)}; ${sent.length} sent`);
      check(say(`and the page says which was added, without claiming the other (${how})`), (await d.alert(`${first} was already added`).count()) === 1 && (await page.locator("[data-toast]", { hasText: `Added ${second}` }).count()) === 0);
      if (i % 2) {
        await pause(page);
        await d.button("Add this too").dblclick();
        await d.toast(`Added ${second}`);
        await quiet(page);
        check(say(`Add this too adds it, once (${how})`), (await names(`Yard${i}`)) === [first, second].join(), await names(`Yard${i}`));
      } else {
        await press(page, d.button("Discard it"));
        await quiet(page);
        check(say(`Discard it adds nothing (${how})`), (await names(`Yard${i}`)) === first && (await box.inputValue()) === "", await names(`Yard${i}`));
      }
    });

    await open(viewport, async (page, d) => {
      const { categories } = await other.data();
      const { id, name } = categories[i];
      const read = () => other.category(id);
      await d.manage();
      const sent = writes(page, `/categories/${id}`, "PATCH");
      await d.button(`Rename ${name}`).click();
      await d.sheet.getByLabel(`New name for ${name}`).fill(`Mine ${i}`);
      await other.rename(id, `Theirs ${i}`);
      await press(page, d.button("Save"));
      await quiet(page);
      const field = d.sheet.getByLabel(`New name for Theirs ${i}`);
      await field.focus();
      for (let n = 0; n < 3; n++) await page.keyboard.press("Enter");
      await quiet(page);
      check(say(`${how} on Save doesn't replace a colleague's name`), (await read()).name === `Theirs ${i}` && sent.length === 1, `${(await read()).name}, ${sent.length} sent`);
      check(say(`and nothing says it was renamed (${how})`), (await page.locator("[data-toast]", { hasText: "Renamed" }).count()) === 0 && (await d.alert(`now called Theirs ${i}`).count()) === 1);
      if (i % 2) {
        await d.button(`Keep Theirs ${i}`).click();
        check(say(`Keep leaves theirs, and focus on Rename (${how})`), (await read()).name === `Theirs ${i}` && (await d.focusBecomes(`Rename Theirs ${i}`)) && sent.length === 1);
      } else {
        await pause(page);
        await d.button("Use my name").dblclick();
        await d.toast(`Renamed to Mine ${i}.`);
        await quiet(page);
        check(say(`Use my name renames it, once (${how})`), (await read()).name === `Mine ${i}` && sent.length === 2, `${(await read()).name}, ${sent.length} sent`);
      }
    });

    await open(viewport, async (page, d) => {
      const { id, name } = (await other.data()).categories[4 + (i % 2)];
      await d.manage();
      const sent = writes(page, `/categories/${id}`, "PATCH");
      await d.button(`Rename ${name}`).click();
      await d.sheet.getByLabel(`New name for ${name}`).fill(`Plain ${i}`);
      await press(page, d.button("Save"));
      await quiet(page);
      const { name: now } = await other.category(id);
      check(say(`${how} on an ordinary rename sends it once, and the new name stays`), now === `Plain ${i}` && sent.length === 1, `${now}, ${sent.length} sent`);
    });
  }

  await open(DESKTOP, async (page, d) => {
    await d.manage();
    const box = d.sheet.getByLabel("New category");
    await loseAnswers(page, "/categories");
    await box.fill("Shed");
    await box.press("Enter");
    await d.sheet.getByText("It may have been added").waitFor();
    await box.fill("Shed two");
    await box.press("Enter");
    await d.sheet.getByText("already added").waitFor();
    await d.manage(); // a new page
    await box.focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
    await quiet(page);
    check(say("after a reload too, only its own button adds the second"), (await names("Shed")) === "Shed" && (await box.inputValue()) === "Shed two", await names("Shed"));
  });
}

/** Names that the server tidies are recognised as the user's own. */
async function tidyNameChecks(open, other, check) {
  const say = (text) => `stockroom tidied names: ${text}`;
  const toasts = async (page) => (await page.locator("[data-toast]").allInnerTexts()).join(" | ").trim();
  for (const [what, typed, i] of [["two spaces", "  Deep  clean ", 0], ["a tab and a no-break space", "Wet\t\u00a0clean", 1]]) {
    const clean = i ? "Wet clean" : "Deep clean";
    await open(i ? DESKTOP : MOBILE, async (page, d) => {
      const { id, name } = (await other.data()).categories[i];
      await d.manage();
      const rename = async (from, text) => {
        await d.button(`Rename ${from}`).click();
        await d.sheet.getByLabel(`New name for ${from}`).fill(text);
        await d.button("Save").click();
      };
      await rename(name, typed);
      await d.toast("Renamed to");
      const said = await toasts(page);
      check(say(`${what}: renamed, and nobody else is blamed`), (await other.category(id)).name === clean && said === `Renamed to ${clean}.`, `${(await other.category(id)).name}; ${said}`);

      // The same when the answer was lost, and someone else really did rename it since.
      await loseAnswers(page, `/categories/${id}`, { method: "PATCH" });
      await rename(clean, `${typed}  ed  up`);
      await d.sheet.getByText("It may have been saved").waitFor();
      await d.button("Save").click();
      await d.toast("ed up");
      const again = await toasts(page);
      check(say(`${what}: retried after a lost answer, the same`), (await other.category(id)).name === `${clean} ed up` && again === `Renamed to ${clean} ed up.`, again);
    });
  }

  await open(DESKTOP, async (page, d) => {
    const { id, name } = (await other.data()).categories[2];
    await d.manage();
    await loseAnswers(page, `/categories/${id}`, { method: "PATCH" });
    await d.button(`Rename ${name}`).click();
    await d.sheet.getByLabel(`New name for ${name}`).fill("My  own");
    await d.button("Save").click();
    await d.sheet.getByText("It may have been saved").waitFor();
    await other.rename(id, "Colleague's");
    await d.button("Save").click();
    await d.toast("Renamed to");
    check(say("a colleague's real rename since is still reported, and stays"), (await other.category(id)).name === "Colleague's" && /someone has renamed it Colleague's since/.test(await toasts(page)), await toasts(page));
  });

  await open(MOBILE, async (page, d) => {
    await d.manage();
    const sent = writes(page, "/categories");
    await loseAnswers(page, "/categories");
    const box = d.sheet.getByLabel("New category");
    await box.fill("Cold  store");
    await box.press("Enter");
    await d.sheet.getByText("It may have been added").waitFor();
    await box.fill("Cold store");
    await box.press("Enter");
    await d.toast("Already added Cold store");
    await quiet(page);
    const made = (await other.data()).categories.filter((c) => c.name.startsWith("Cold")).map((c) => c.name).join();
    check(say("spaced differently on the retry, a new category is the same request"), made === "Cold store" && sent[0].requestId === sent[1].requestId, made);
  });
}

/** "Not recorded" is news until the user deals with it. */
async function missedChecks(open, other, check) {
  const say = (text) => `stockroom not recorded: ${text}`;
  const levelOf = async (id) => (await other.product(id)).product.level;
  /** 7 never arrives; then 9 is entered. */
  const miss = async (page, d, id) => {
    await d.visit(id);
    await loseAnswers(page, `/products/${id}/movements`, { arrive: false });
    await d.amount().fill("7");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await d.amount().fill("9");
  };
  for (const [i, [how, press]] of Object.entries(PRESSES).entries()) {
    const id = `p_02${i}`;
    await open(i % 2 ? DESKTOP : MOBILE, async (page, d) => {
      const news = d.alert("Not recorded: Received 7");
      const start = await levelOf(id);
      await miss(page, d, id);
      await press(page, d.button("Record"));
      await quiet(page);
      await page.keyboard.press("Enter");
      const shown = async () => (await news.count()) === 1;
      check(say(`${how} on Record leaves the news about the missing one`), (await shown()) && (await levelOf(id)) === start + 9, `${start} → ${await levelOf(id)}`);
      await d.amount().fill("4");
      const typing = await shown();
      await d.button("Record").click();
      await d.toast("Received 4");
      check(say(`so do typing and recording something else (${how})`), typing && (await shown()) && (await levelOf(id)) === start + 13, `${start} → ${await levelOf(id)}`);
      await d.close();
      await page.reload();
      await d.visit(id);
      check(say(`so do closing and reloading (${how})`), await shown());
      if (i % 2) {
        await press(page, news.getByRole("button", { name: "Put it back", exact: true }));
        await quiet(page);
        check(say(`Put it back fills it in, and records nothing by itself (${how})`), (await d.amount().inputValue()) === "7" && (await levelOf(id)) === start + 13 && !(await shown()), `${start} → ${await levelOf(id)}`);
        await d.button("Record").click();
        await d.toast("Received 7");
        check(say(`recorded then, it counts once (${how})`), (await levelOf(id)) === start + 20, `${start} → ${await levelOf(id)}`);
      } else {
        await press(page, news.getByRole("button", { name: "Dismiss", exact: true }));
        await quiet(page);
        await page.reload();
        await d.loaded();
        check(say(`Dismiss lets go of it, for good (${how})`), !(await shown()) && (await levelOf(id)) === start + 13);
      }
    });
  }
}

/** An edit is recognised as saved however its values were typed. */
async function tidyEditChecks(open, other, check) {
  const say = (text) => `stockroom tidied edits: ${text}`;
  const get = async (id) => (await other.product(id)).product;
  const EDITS = [
    ["a cost of 2.5", "Unit cost (KWD)", "2.5", "unitCost", 2500],
    ["a cost of 1,002.5", "Unit cost (KWD)", "1,002.5", "unitCost", 1_002_500],
    ["a cost of 3", "Unit cost (KWD)", " 3 ", "unitCost", 3000],
    ["a SKU in lower case", "SKU", "low-1", "sku", "LOW-1"],
    ["a name with two spaces", "Name", "Big  box", "name", "Big box"],
    ["a reorder point of 1,200", "Reorder point", "1,200", "reorderPoint", 1200],
  ];
  for (const [i, [what, label, typed, field, value]] of EDITS.entries()) {
    await open(i % 2 ? DESKTOP : MOBILE, async (page, d) => {
      const id = `p_03${i}`;
      const sent = writes(page, `/products/${id}`, "PATCH");
      await d.visit(id);
      await loseAnswers(page, `/products/${id}`, { method: "PATCH" });
      await d.button("Edit").click();
      await d.sheet.getByLabel(label).fill(typed);
      await d.button("Save changes").click();
      await d.alert("It may have been saved").waitFor();
      const { version } = await get(id);
      await page.reload();
      await d.loaded();
      await quiet(page);
      check(say(`${what}, saved without an answer, isn't called unsaved after a reload`), (await get(id))[field] === value && (await d.sheet.getByText("not saved yet").count()) === 0, `${(await get(id))[field]}; ${(await d.sheet.getByRole("note").allInnerTexts()).join()}`);
      await d.close();
      await d.visit(id);
      check(say(`nor when opened again: nothing is left to save (${what})`), (await d.button("Edit").count()) === 1 && (await get(id)).version === version && sent.length === 1);
      if (i > 1) return;
      await other.reset();
      await page.reload();
      await d.loaded();
      await quiet(page);
      check(say(`nor after the demo data is reset (${what})`), (await d.sheet.getByText("Not saved before").count()) === 0, (await d.sheet.getByRole("note").allInnerTexts()).join());
    });
  }

  await open(DESKTOP, async (page, d) => {
    // The control: one that never arrived isn't called saved.
    const before = (await get("p_036")).unitCost;
    await d.visit("p_036");
    await loseAnswers(page, "/products/p_036", { method: "PATCH", arrive: false });
    await d.button("Edit").click();
    await d.sheet.getByLabel("Unit cost (KWD)").fill("2.5");
    await d.button("Save changes").click();
    await d.alert("It may have been saved").waitFor();
    await page.reload();
    await d.loaded();
    check(say("one that never arrived is kept, and still in doubt"), (await d.sheet.getByLabel("Unit cost (KWD)").inputValue()) === "2.5" && (await d.alert("It may have been saved").count()) === 1 && (await get("p_036")).unitCost === before);
    await d.button("Save changes").click();
    await d.toast("Saved");
    check(say("and saved by the next press"), (await get("p_036")).unitCost === 2500, `${(await get("p_036")).unitCost}`);
  });

  await open(DESKTOP, async (page, d) => {
    await d.visit("p_037");
    await loseAnswers(page, "/products/p_037", { method: "PATCH" });
    await d.button("Edit").click();
    await d.sheet.getByLabel("Unit cost (KWD)").fill("2.5");
    await d.button("Save changes").click();
    await d.alert("It may have been saved").waitFor();
    await d.sheet.getByLabel("Unit cost (KWD)").fill("2.6");
    await d.button("Save changes").click();
    await d.toast("Saved");
    check(say("corrected after a lost answer, the user's own first save isn't taken for a colleague's"), (await get("p_037")).unitCost === 2600 && (await d.button("Review").count()) === 0, `${(await get("p_037")).unitCost}`);
  });
}

/** Twice at one spot, as a person does it: by the second click the page may have changed under the pointer. */
async function clickTwice(page, button, { gap = 200, times = 2 } = {}) {
  await pause(page); // the first of them is meant, whatever was pressed here before
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  for (let i = 0; i < times; i++) {
    if (i > 0) await page.waitForTimeout(gap);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
}
/** Long enough that the next press can only be meant (press-guard.mjs). */
const pause = (page) => page.waitForTimeout(900);
const SIZES = [320, 360, 375, 412, 768, 1280].map((width) => ({ width, height: width < 768 ? 740 : 800 }));

/** Fates for the requests to `path`, in order: "never" arrives, or is saved and its answer "lost". */
async function fates(page, path, ...list) {
  await page.route(`**${API}${path}`, async (route) => {
    if (route.request().method() !== "POST" || list.length === 0) return route.fallback();
    if (list.shift() === "lost") await route.fetch();
    await route.abort("failed");
  });
}

/** A second click, 200 ms later, never presses a button that has moved there meanwhile. */
async function movedButtonChecks(open, other, check) {
  const say = (text) => `stockroom moved buttons: ${text}`;
  const get = async (id) => (await other.product(id)).product;
  let n = 0;
  const next = () => `p_0${String(++n).padStart(2, "0")}`;
  for (const size of SIZES) {
    const at = `${size.width}px`;
    await open(size, async (page, d) => {
      const id = next();
      await d.visit(id);
      await d.button("Edit").click();
      await d.sheet.getByLabel("Name").fill("Mine");
      await other.edit(id, { name: "Theirs" });
      await d.button("Save changes").click();
      await d.button("Review").waitFor();
      const sent = writes(page, `/products/${id}`, "PATCH");
      await clickTwice(page, d.button("Review"));
      await quiet(page);
      const field = await d.sheet.getByLabel("Name").inputValue().catch(() => "closed");
      check(say(`Review clicked twice only reviews (${at})`), (await get(id)).name === "Theirs" && field === "Mine" && sent.length === 0 && (await d.button("Replace with mine").count()) === 1, `server ${(await get(id)).name}, field ${field}`);
      await clickTwice(page, d.button("Replace with mine"));
      await d.toast("Saved Mine");
      await quiet(page);
      check(say(`Replace with mine, meant, then saves it once (${at})`), (await get(id)).name === "Mine" && sent.length === 1, `${(await get(id)).name}, ${sent.length} sent`);
    });

    await open(size, async (page, d) => {
      const id = next();
      const { level } = await get(id);
      const news = d.alert("Not recorded: Received 5");
      await d.visit(id);
      await fates(page, `/products/${id}/movements`, "never", "lost");
      for (const amount of ["5", "6"]) {
        await d.amount().fill(amount);
        await d.button("Record").click();
        await d.alert("It may have been recorded").waitFor();
      }
      await d.button("Record").click();
      await d.button("Done").waitFor();
      const before = await news.count();
      await clickTwice(page, d.button("Done"));
      await quiet(page);
      const after = [await news.count(), await d.alert("Already recorded").count()].join();
      await page.reload();
      await d.loaded();
      check(say(`Done clicked twice closes only its own message (${at})`), before === 1 && after === "1,0" && (await news.count()) === 1 && (await get(id)).level === level + 6, `${before} → ${after}, after a reload ${await news.count()}; ${level} → ${(await get(id)).level}`);
    });

    await open(size, async (page, d) => {
      const id = next();
      const { level } = await get(id);
      const news = d.alert("Not recorded");
      await d.visit(id);
      await fates(page, `/products/${id}/movements`, "never", "never");
      for (const amount of ["5", "6"]) {
        await d.amount().fill(amount);
        await d.button("Record").click();
        await d.alert("It may have been recorded").waitFor();
      }
      await d.amount().fill("7");
      await d.button("Record").click();
      await d.toast("Received 7");
      await quiet(page);
      const before = await news.count();
      await clickTwice(page, d.button("Dismiss").first());
      await quiet(page);
      check(say(`Dismiss clicked twice lets go of one of two (${at})`), before === 2 && (await news.count()) === 1 && (await d.alert("Not recorded: Received 6").count()) === 1 && (await get(id)).level === level + 7, `${before} → ${await news.count()}`);
      await pause(page);
      await d.choose("Dismiss");
      await quiet(page);
      check(say(`and of the other when that is meant (${at})`), (await news.count()) === 0);
    });
  }

  // The page is busy from just after the change until long after the second click.
  await open(SIZES[4], async (page, d) => {
    const id = next();
    await d.visit(id);
    await d.button("Edit").click();
    await d.sheet.getByLabel("Name").fill("Mine");
    await other.edit(id, { name: "Theirs" });
    await d.button("Save changes").click();
    await pause(page);
    const box = await d.button("Review").boundingBox();
    const at = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.click(...at);
    await d.button("Use theirs").waitFor();
    await page.waitForTimeout(150);
    const busy = page.evaluate(() => {
      for (const end = performance.now() + 1200; performance.now() < end; );
    });
    await page.waitForTimeout(100);
    await page.mouse.click(...at);
    await busy;
    await quiet(page);
    const field = await d.sheet.getByLabel("Name").inputValue().catch(() => "closed");
    check(say("nor does a second click that a busy page handles late"), (await get(id)).name === "Theirs" && field === "Mine", `server ${(await get(id)).name}, field ${field}`);
  });

  for (const size of [SIZES[0], SIZES[4]]) {
    await open(size, async (page, d) => {
      const id = next();
      await d.visit(id);
      await d.button("Edit").click();
      await d.sheet.getByLabel("Name").fill("Mine");
      await other.edit(id, { name: "Theirs" });
      await d.button("Save changes").click();
      await d.button("Review").waitFor();
      const slow = await hold(page, `/products/${id}`, "GET");
      const clicking = clickTwice(page, d.button("Review"), { times: 12 });
      await slow.started;
      await page.waitForTimeout(700);
      await slow.release();
      await clicking;
      await quiet(page);
      const field = await d.sheet.getByLabel("Name").inputValue().catch(() => "closed");
      check(say(`nor does clicking on and on while the latest loads (${size.width}px)`), (await get(id)).name === "Theirs" && field === "Mine", `server ${(await get(id)).name}, field ${field}`);
    });
  }
}

/** Of several unanswered entries, each that was never saved is said to be, whatever became of the others. */
async function lostEntryChecks(open, other, check) {
  const say = (text) => `stockroom lost entries: ${text}`;
  const levelOf = async (id) => (await other.product(id)).product.level;
  for (const [i, size] of [SIZES[0], MOBILE, DESKTOP].entries()) {
    const at = `${size.width}px`;
    await open(size, async (page, d) => {
      const id = `p_01${i}`;
      const start = await levelOf(id);
      const seven = d.alert("Not recorded: Received 7");
      const sent = [];
      page.on("request", (r) => r.method() === "POST" && r.url().endsWith(`/products/${id}/movements`) && sent.push(r.postDataJSON()));
      await d.visit(id);
      await fates(page, `/products/${id}/movements`, "never", "lost");
      for (const amount of ["7", "9"]) {
        await d.amount().fill(amount);
        await d.button("Record").click();
        await d.alert("It may have been recorded").waitFor();
      }
      await d.amount().fill("4");
      await d.button("Record").click();
      await d.alert("Already recorded: Received 9").waitFor();
      check(say(`7 never arrived, 9 did: entering 4 says so of both (${at})`), (await seven.count()) === 1 && (await levelOf(id)) === start + 9, `${start} → ${await levelOf(id)}, ${await seven.count()} said`);
      await page.reload();
      await d.loaded();
      check(say(`and still does after a reload (${at})`), (await seven.count()) === 1 && (await d.alert("Already recorded: Received 9").count()) === 1);
      await d.choose("Record this too");
      await d.toast("Received 4");
      await quiet(page);
      check(say(`Record this too records the 4 and leaves the news about the 7 (${at})`), (await seven.count()) === 1 && (await levelOf(id)) === start + 13, `${start} → ${await levelOf(id)}`);
      const late = await other.deliver(id, sent[0]);
      check(say(`the 7, should it still arrive, is refused, as the page said (${at})`), late.status === 409 && (await levelOf(id)) === start + 13, `${late.status}, ${start} → ${await levelOf(id)}`);
      await d.visit();
      const notice = page.getByRole("note").filter({ hasText: "Received 7" });
      const listed = await notice.count();
      if (listed) await notice.getByRole("button", { name: "Show" }).click();
      check(say(`with the product closed the page says it, and leads to it (${at})`), listed === 1 && (await settles(seven.waitFor({ timeout: 5000 }))));
      if (!listed) return;
      await pause(page);
      await seven.getByRole("button", { name: "Put it back" }).click();
      await d.button("Record").click();
      await d.toast("Received 7");
      await quiet(page);
      check(say(`put back and recorded, everything entered counts once (${at})`), (await levelOf(id)) === start + 20 && (await seven.count()) === 0, `${start} → ${await levelOf(id)}`);
    });
  }

  await open(MOBILE, async (page, d) => {
    const start = await levelOf("p_013");
    await d.visit("p_013");
    await fates(page, "/products/p_013/movements", "never", "never", "lost");
    for (const amount of ["5", "6", "9"]) {
      await d.amount().fill(amount);
      await d.button("Record").click();
      await d.alert("It may have been recorded").waitFor();
    }
    await other.receive("p_013", 100);
    await d.amount().fill("4");
    await d.button("Record").click();
    await d.alert("Already recorded: Received 9").waitFor();
    await d.choose("Discard it");
    await page.reload();
    await d.loaded();
    const said = (await d.alert("Not recorded").allInnerTexts()).map((t) => t.match(/Received \d+/)?.[0]).join();
    check(say("two that never arrived are both named, with a colleague's delivery in between"), said === "Received 5,Received 6" && (await levelOf("p_013")) === start + 109, `${said}; ${start} → ${await levelOf("p_013")}`);
  });

  for (const size of [MOBILE, DESKTOP]) {
    const at = `${size.width}px`;
    const tag = size === MOBILE ? "M" : "D";
    const names = async () => (await other.data()).categories.map((c) => c.name).filter((n) => /^(One|Two|Three) [MD]$/.test(n) && n.endsWith(tag)).join();
    await open(size, async (page, d) => {
      const news = d.alert(`Not added: One ${tag}`);
      await d.manage();
      await fates(page, "/categories", "never", "lost");
      for (const name of ["One", "Two"]) {
        await d.sheet.getByLabel("New category").fill(`${name} ${tag}`);
        await d.button("Add").click();
        await d.sheet.getByText("It may have been added").waitFor();
      }
      await d.sheet.getByLabel("New category").fill(`Three ${tag}`);
      await d.button("Add").click();
      await d.button("Add this too").waitFor();
      check(say(`a category that never arrived is said not to be added (${at})`), (await news.count()) === 1 && (await names()) === `Two ${tag}`, await names());
      await d.choose("Add this too");
      await d.toast(`Added Three ${tag}`);
      await page.goto(page.url());
      await page.locator("main p[aria-live]").first().waitFor();
      const notice = page.getByRole("note").filter({ hasText: `One ${tag}` });
      const listed = await notice.count();
      check(say(`and still is after a reload, on the page (${at})`), listed === 1 && (await names()) === `Three ${tag},Two ${tag}`, await names());
      if (!listed) return;
      await notice.getByRole("button", { name: "Show" }).click();
      await news.getByRole("button", { name: "Put it back" }).click();
      await d.button("Add").click();
      await d.toast(`Added One ${tag}`);
      await quiet(page);
      check(say(`put back, it is added once (${at})`), (await names()) === `One ${tag},Three ${tag},Two ${tag}` && (await news.count()) === 0, await names());
    });

    const skus = async () => (await other.data()).products.map((p) => p.sku).filter((s) => s.startsWith(`LST-${tag}`)).sort().join();
    await open(size, async (page, d) => {
      const news = d.alert(`Not added: Lost 1 (LST-${tag}1)`);
      const name = async (n) => {
        await d.sheet.getByLabel("Name").fill(`Lost ${n}`);
        await d.sheet.getByLabel("SKU").fill(`LST-${tag}${n}`);
        await d.button("Add product").click();
      };
      await d.visit();
      await page.getByRole("button", { name: "Add product" }).first().click();
      await fates(page, "/products", "never", "lost");
      await d.sheet.getByLabel("Unit cost (KWD)").fill("1.10");
      await d.sheet.getByLabel("Reorder point").fill("2");
      for (const n of [1, 2]) {
        await name(n);
        await d.alert("It may have been saved").waitFor();
      }
      await name(3);
      await d.button("Add this too").waitFor();
      check(say(`a product that never arrived is said not to be added (${at})`), (await news.count()) === 1 && (await skus()) === `LST-${tag}2`, await skus());
      await d.choose("Add this too");
      await d.toast("Added Lost 3");
      await d.visit();
      const notice = page.getByRole("note").filter({ hasText: "Lost 1" });
      const listed = await notice.count();
      check(say(`and still is after a reload, on the page (${at})`), listed === 1 && (await skus()) === `LST-${tag}2,LST-${tag}3`, await skus());
      if (!listed) return;
      await notice.getByRole("button", { name: "Show" }).click();
      await news.getByRole("button", { name: "Put it back" }).click();
      await d.button("Add product").click();
      await d.toast("Added Lost 1");
      await quiet(page);
      check(say(`put back, it is added once (${at})`), (await skus()) === `LST-${tag}1,LST-${tag}2,LST-${tag}3` && (await page.getByRole("note").filter({ hasText: "Lost 1" }).count()) === 0, await skus());
    });
  }
}

/** Discard and Put it back, pressed more than once, save nothing, whatever else is in the form. */
async function recoverChecks(open, other, check) {
  const say = (text) => `stockroom recovery: ${text}`;
  const get = async (id) => (await other.product(id)).product;
  const categories = async () => (await other.data()).categories.map((c) => c.name);
  for (const [i, [how, press]] of Object.entries(PRESSES).entries()) {
    const size = i % 2 ? MOBILE : DESKTOP;
    const idle = async (page) => (await actionInFocus(page)) === "";
    await open(size, async (page, d) => {
      const id = `p_02${i}`;
      await d.visit(id);
      await d.amount().fill("9");
      await other.reset();
      const { level } = await get(id);
      await page.reload();
      await d.loaded();
      await d.amount().fill("5");
      await press(page, d.button("Discard"));
      await quiet(page);
      check(say(`${how} on Discard doesn't record what is in the form`), (await get(id)).level === level && (await d.amount().inputValue()) === "5" && (await d.sheet.getByText("before the demo data was reset").count()) === 0 && (await idle(page)), `${level} → ${(await get(id)).level}; ${await actionInFocus(page)}`);
    });

    await open(size, async (page, d) => {
      const id = `p_03${i}`;
      await d.visit(id);
      await d.amount().fill("9");
      await other.reset();
      const { reorderPoint } = await get(id);
      await page.reload();
      await d.loaded();
      await d.button("Edit").click();
      await d.sheet.getByLabel("Reorder point").fill("77");
      await press(page, d.button("Discard"));
      await quiet(page);
      const field = await d.sheet.getByLabel("Reorder point").inputValue().catch(() => "closed");
      check(say(`nor save an open edit (${how})`), (await get(id)).reorderPoint === reorderPoint && field === "77" && (await idle(page)), `${reorderPoint} → ${(await get(id)).reorderPoint}, field ${field}`);
    });

    await open(size, async (page, d) => {
      await d.manage();
      await d.button("Rename Tools").click();
      await d.sheet.getByLabel("New name for Tools").fill("Before the reset");
      await other.reset();
      await d.manage();
      await d.sheet.getByLabel("New category").fill("Half typed");
      await press(page, d.button("Discard"));
      await quiet(page);
      check(say(`nor add a half-typed category (${how})`), !(await categories()).includes("Half typed") && (await d.sheet.getByLabel("New category").inputValue()) === "Half typed" && (await idle(page)), (await categories()).join());
      await d.sheet.getByLabel("New category").fill("");
    });

    await open(size, async (page, d) => {
      const id = `p_04${i}`;
      const { level } = await get(id);
      const sent = writes(page, `/products/${id}/movements`);
      await d.visit(id);
      await fates(page, `/products/${id}/movements`, "never");
      await d.amount().fill("7");
      await d.button("Record").click();
      await d.alert("It may have been recorded").waitFor();
      await d.amount().fill("");
      await press(page, d.button("Put it back"));
      await quiet(page);
      check(say(`${how} on Put it back fills the entry in and records nothing`), (await get(id)).level === level && (await d.amount().inputValue()) === "7" && sent.length === 1 && (await idle(page)), `${level} → ${(await get(id)).level}, ${sent.length} sent; ${await actionInFocus(page)}`);
      await pause(page);
      await d.button("Record").click();
      await d.toast("Received 7");
      check(say(`Record then does, once (${how})`), (await get(id)).level === level + 7);
    });

    await open(size, async (page, d) => {
      const name = `Alpha ${i}`;
      const sent = writes(page, "/categories");
      await d.manage();
      await fates(page, "/categories", "never");
      await d.sheet.getByLabel("New category").fill(name);
      await d.button("Add").click();
      await d.sheet.getByText("It may have been added").waitFor();
      await d.sheet.getByLabel("New category").fill("");
      await press(page, d.button("Put it back"));
      await quiet(page);
      check(say(`the same for a category (${how})`), !(await categories()).includes(name) && (await d.sheet.getByLabel("New category").inputValue()) === name && sent.length === 1 && (await idle(page)), `${sent.length} sent`);
    });

    await open(size, async (page, d) => {
      const sku = `PUT-${i}`;
      const added = async () => (await other.data()).products.filter((p) => p.sku === sku).length;
      const sent = writes(page, "/products");
      await d.visit();
      await page.getByRole("button", { name: "Add product" }).first().click();
      await fates(page, "/products", "never");
      const fields = [["Name", "Put back"], ["SKU", sku], ["Unit cost (KWD)", "1.10"], ["Reorder point", "2"]];
      for (const [label, text] of fields) await d.sheet.getByLabel(label).fill(text);
      await d.button("Add product").click();
      await d.alert("It may have been saved").waitFor();
      for (const [label] of fields) await d.sheet.getByLabel(label).fill("");
      await press(page, d.button("Put it back"));
      await quiet(page);
      const back = await d.sheet.getByLabel("SKU").inputValue().catch(() => "closed");
      check(say(`and for a product (${how})`), (await added()) === 0 && back === sku && sent.length === 1 && (await idle(page)), `${await added()} added, ${sent.length} sent`);
    });
  }
}

/** Two clicks or taps at a point, as a person does them. */
async function twiceAt(page, { x, y }, gap, touch) {
  const press = () => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  await press();
  await page.waitForTimeout(gap);
  await press();
}
const centre = async (locator) => {
  const { x, y, width, height } = await locator.boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
};

/** A second press never reaches what a sheet, opening or closing, has just put under the pointer. */
async function openCloseChecks(open, other, check) {
  const say = (text) => `stockroom opening and closing: ${text}`;
  const get = async (id) => (await other.product(id)).product;
  const rowOf = (page, id) => page.locator(`main a[href*="product=${id}"]`).filter({ visible: true }).first();
  const news = (page) => page.getByText("Not recorded", { exact: false }).filter({ visible: true });
  /** Scrolls the page so the product's row is under the point, and returns whether it is. */
  const bring = (page, id, { x, y }) =>
    rowOf(page, id).evaluate((link, { x, y }) => {
      const r = link.getBoundingClientRect();
      window.scrollBy(0, r.top + r.height / 2 - y);
      return document.elementFromPoint(x, y)?.closest("a") === link;
    }, { x, y });

  // A kept entry: where Record and Clear come up. News: where Dismiss does.
  const tall = { width: 412, height: 915 };
  const cases = [
    ["Record", tall, "p_020", 300], ["Record", tall, "p_021", 500],
    ["Clear", SIZES[0], "p_022", 400], ["Clear", MOBILE, "p_023", 400], ["Clear", SIZES[4], "p_024", 300],
    ["Dismiss", SIZES[0], "p_025", 400], ["Dismiss", MOBILE, "p_026", 300], ["Dismiss", SIZES[4], "p_027", 400], ["Dismiss", DESKTOP, "p_028", 400],
  ];
  for (const [name, size, id, gap] of cases) {
    await open(size, async (page, d) => {
      const at = `${size.width}px, ${gap} ms`;
      const touch = size.width < 768;
      await d.visit(id);
      if (name === "Dismiss") {
        await fates(page, `/products/${id}/movements`, "never");
        await d.amount().fill("5");
        await d.button("Record").click();
        await d.alert("It may have been recorded").waitFor();
        await d.amount().fill("6");
        await d.button("Record").click();
        await d.button("Dismiss").waitFor();
      } else await d.amount().fill("24");
      await d.close();
      await quiet(page);
      const { level } = await get(id);
      // Once, to see where the button comes up; then twice at that point.
      await rowOf(page, id).click();
      await d.button(name).waitFor();
      await quiet(page);
      await page.waitForTimeout(400);
      const point = await centre(d.button(name));
      await d.close();
      await page.waitForTimeout(400);
      const under = await bring(page, id, point);
      await pause(page);
      await twiceAt(page, point, gap, touch);
      await d.sheet.waitFor();
      await quiet(page);
      const kept = name === "Dismiss" ? (await d.alert("Not recorded: Received 5").count()) === 1 : (await d.amount().inputValue()) === "24";
      check(say(`a row clicked twice doesn't press ${name}, which comes up there (${at})`), under && (await get(id)).level === level && kept, `row there: ${under}; ${level} → ${(await get(id)).level}, kept: ${kept}`);
      if (name !== "Record") return;
      await pause(page);
      await page.touchscreen.tap(point.x, point.y);
      await d.toast("Received 24");
      check(say(`but does once the user means it (${at})`), (await get(id)).level === level + 24);
    });
  }

  await open(tall, async (page, d) => {
    const id = "p_019";
    await d.visit();
    await rowOf(page, id).click();
    await d.loaded();
    const { x, y } = await centre(d.button("Close"));
    await d.close();
    const other = "p_018";
    await bring(page, id, { x: x - 60, y });
    await pause(page);
    await page.mouse.click(x - 60, y);
    await d.sheet.waitFor();
    await page.keyboard.press("Escape");
    await d.sheet.waitFor({ state: "hidden" });
    const there = await bring(page, other, { x: x - 60, y });
    await page.mouse.click(x - 60, y);
    check(say("but after Escape, a click at the same spot is meant, however soon"), there && (await settles(d.sheet.waitFor({ timeout: 3000 }))) && page.url().includes(other), `row there: ${there}; ${page.url().split("?")[1]}`);
  });

  for (const [size, gap] of [[DESKTOP, 400], [DESKTOP, 500], [SIZES[0], 300], [MOBILE, 300], [SIZES[4], 300]])
    await open(size, async (page, d) => {
      const at = `${size.width}px, ${gap} ms`;
      await d.visit("p_001"); // by its address, so the header, Sign out included, is behind Close
      await d.amount().fill("24");
      await pause(page);
      await twiceAt(page, await centre(d.button("Close")), gap, size.width < 768);
      await page.waitForTimeout(900);
      await quiet(page);
      const drafts = await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.includes(":draft:")).length);
      const confirming = await page.getByRole("button", { name: "Reset demo data" }).getAttribute("aria-expanded").catch(() => "gone");
      check(say(`Close clicked twice only closes (${at})`), !page.url().includes("/login") && !page.url().includes("product=") && drafts === 1 && confirming === "false" && (await d.sheet.count()) === 0, `${new URL(page.url()).pathname + new URL(page.url()).search}, ${drafts} drafts, confirm ${confirming}`);
    });

  for (const size of [MOBILE, SIZES[4], DESKTOP])
    await open(size, async (page, d) => {
      await d.visit();
      await page.getByRole("button", { name: "Add product" }).first().click();
      await d.sheet.getByLabel("Name").fill("Half");
      await pause(page);
      await twiceAt(page, await centre(d.button("Cancel")), 300, size.width < 768);
      await page.waitForTimeout(900);
      check(say(`nor does Cancel press what is behind it (${size.width}px)`), new URL(page.url()).search === "" && (await d.sheet.count()) === 0, page.url().split("?")[1]);
    });

  for (const name of ["Cancel", "Reset"])
    await open(DESKTOP, async (page, d) => {
      await d.visit();
      await page.getByRole("button", { name: "Reset demo data" }).click();
      const button = page.locator("#stockroom-reset").getByRole("button", { name, exact: true });
      await pause(page);
      await twiceAt(page, await centre(button), 300, false);
      await page.waitForTimeout(600);
      await quiet(page);
      check(say(`${name} in the reset confirm doesn't press the figure that moves there`), new URL(page.url()).search === "", page.url().split("?")[1]);
    });

  await open(MOBILE, async (page, d) => {
    await d.visit();
    await page.getByRole("button", { name: "Add product" }).first().click();
    await PRESSES["Enter held down"](page, d.button("Cancel"));
    await page.waitForTimeout(400);
    check(say("Enter held down on Cancel closes the sheet and leaves it closed"), (await d.sheet.count()) === 0);
  });

  /** Focus after closing: on something of the page. */
  const landed = (page) => settles(page.waitForFunction(() => document.activeElement && document.activeElement !== document.body && !document.activeElement.closest("[role=dialog]"), null, { timeout: 3000 }));
  await open(MOBILE, async (page, d) => {
    const id = "p_031";
    await d.visit(id);
    await fates(page, `/products/${id}/movements`, "never");
    for (const amount of ["5", "6"]) {
      await d.amount().fill(amount);
      await d.button("Record").click();
      await (amount === "5" ? d.alert("It may have been recorded") : d.button("Dismiss")).waitFor();
    }
    await d.close();
    await page.getByRole("button", { name: "Show", exact: true }).click();
    await d.choose("Dismiss");
    await d.close();
    check(say("focus goes to the list when the Show that opened the sheet is gone"), (await news(page).count()) === 0 && (await landed(page)), await d.active());
  });
  await open(DESKTOP, async (page, d) => {
    const id = "p_032";
    const { level } = await get(id);
    await other.ship(id, level);
    await d.visit();
    await page.getByRole("button", { name: /^Out \d/ }).click();
    await rowOf(page, id).click();
    await d.amount().fill("9000");
    await d.button("Record").click();
    await d.toast("Received 9,000");
    await quiet(page);
    await d.close();
    check(say("and when the row that did has left the list"), (await rowOf(page, id).count()) === 0 && (await landed(page)), await d.active());
  });
}

/** What the servers' and the forms' bookkeeping must still say when answers cross. */
async function crossedChecks(open, other, check) {
  const say = (text) => `stockroom crossed answers: ${text}`;
  const add = async (d, name) => {
    await d.sheet.getByLabel("Name").fill(name);
    await d.sheet.getByLabel("SKU").fill(`X-${name}`);
    await d.sheet.getByLabel("Unit cost (KWD)").fill("1.10");
    await d.sheet.getByLabel("Reorder point").fill("2");
    await d.button("Add product").click();
  };
  const start = async (page, d) => {
    await d.visit();
    await page.getByRole("button", { name: "Add product" }).first().click();
  };
  const reopen = async (page) => {
    await pause(page);
    await page.getByRole("button", { name: "Add product" }).first().click();
  };

  await open(DESKTOP, async (page, d) => {
    await start(page, d);
    await fates(page, "/products", "lost");
    await add(d, "Alpha");
    await d.alert("It may have been saved").waitFor();
    const slow = await hold(page, "/products", "POST");
    await add(d, "Beta");
    await slow.started;
    await d.button("Cancel").click();
    await slow.release();
    check(say("cancelled meanwhile, a refusal still says that the earlier one was added"), await d.toast("Alpha was already added. Not saved: Beta."));
  });

  await open(DESKTOP, async (page, d) => {
    await start(page, d);
    await fates(page, "/products", "never");
    await add(d, "Gamma");
    await d.alert("It may have been saved").waitFor();
    const first = await hold(page, "/products", "POST");
    await add(d, "Delta");
    await first.started;
    await d.button("Cancel").click();
    await reopen(page);
    await add(d, "Epsilon");
    await page.waitForTimeout(500);
    await first.release();
    await d.toast("Added Epsilon");
    await quiet(page);
    const said = await page.getByRole("note").filter({ hasText: "Gamma" }).innerText();
    await reopen(page);
    const notices = await d.alert("Not added: Gamma").count();
    check(say("two answers about the same entry say so once"), notices === 1 && said.split("Gamma (").length === 2, `${notices} notices; ${said}`);
    await d.choose("Dismiss");
    check(say("and it stays dismissed"), (await d.alert("Not added: Gamma").count()) === 0);
  });

  await open(DESKTOP, async (page, d) => {
    const id = "p_033";
    const late = [];
    let n = 0;
    await page.route(`**${API}/products/${id}`, async (route) => {
      if (route.request().method() !== "PATCH") return route.fallback();
      n++;
      if (n === 1) await route.fetch();
      if (n === 2) return route.fallback();
      if (n > 2) late.push(route.request().postDataJSON());
      await route.abort("failed");
    });
    await d.visit(id);
    await d.button("Edit").click();
    for (const name of ["Name A", "Name B"]) {
      await d.sheet.getByLabel("Name").fill(name);
      await d.button("Save changes").click();
      await d.alert("It may have been saved").waitFor();
      await quiet(page);
    }
    await d.button("Save changes").click();
    await quiet(page);
    await page.reload();
    await d.button("Cancel").waitFor();
    await quiet(page);
    await d.choose("Cancel");
    const told = await d.toast("No answer came for Name B");
    const { status: answer } = await other.patch(`/products/${id}`, late[0]);
    check(say("an edit whose newer copy can still arrive stays in doubt, though it was sent again for an older version"), told && late.length === 2 && late[0].requestId === late[1].requestId && answer === 200, `said: ${told}; versions ${late.map((b) => b.version)}; the late copy: ${answer}`);
  });

  await open(MOBILE, async (page, d) => {
    await d.manage();
    await fates(page, "/categories", "never");
    const field = d.sheet.getByLabel("New category");
    await field.fill("Lost one");
    await page.keyboard.press("Enter");
    await d.sheet.getByText("It may have been added").waitFor();
    await field.fill("Aaa kept");
    await page.keyboard.press("Enter");
    await d.button("Rename Aaa kept").waitFor();
    await quiet(page);
    const hidden = await hiddenButtons(d);
    check(say("a category's Not added is in view once the list has loaded"), hidden.length === 0 && (await d.alert("Not added: Lost one").count()) === 1, hidden.join());
  });

  await open(MOBILE, async (page, d) => {
    await d.manage();
    const [safety] = (await other.data()).categories.filter((c) => c.name === "Safety");
    await d.button("Rename Safety").click();
    await d.sheet.getByLabel("New name for Safety").fill("Mine");
    await other.rename(safety.id, "Theirs");
    await d.button("Save").focus();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Space");
      await page.waitForTimeout(150);
    }
    await quiet(page);
    check(say("Space pressed again doesn't type over the question about a rename"), (await d.alert("It is now called Theirs").count()) === 1 && (await d.sheet.getByRole("textbox").first().inputValue()) === "Mine", await d.sheet.getByRole("textbox").first().inputValue());
  });
}

/** Buttons that are below the sheet's edge, or under something else. */
const hiddenButtons = (d, selector = "[role=alert] button") =>
  d.sheet.evaluate(
    (sheet, selector) =>
      [...sheet.querySelectorAll(selector)]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return r.bottom > innerHeight || !b.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 2));
        })
        .map((b) => `${b.textContent} ${Math.round(b.getBoundingClientRect().bottom)}`),
    selector,
  );

/** What the last review found besides, and protections nothing else would miss. */
async function smallerChecks(open, other, check) {
  const say = (text) => `stockroom smaller: ${text}`;
  const get = async (id) => (await other.product(id)).product;
  const category = async (name) => (await other.data()).categories.find((c) => c.name === name);

  for (const size of SIZES) {
    await open(size, async (page, d) => {
      const tag = String(size.width);
      await d.manage();
      await fates(page, "/categories", "never", "lost");
      for (const name of ["Aa", "Bb"]) {
        await d.sheet.getByLabel("New category").fill(name + tag);
        await d.button("Add").click();
        await d.sheet.getByText("It may have been added").waitFor();
      }
      await d.sheet.getByLabel("New category").fill(`Cc${tag}`);
      await page.keyboard.press("Enter");
      await d.button("Add this too").waitFor();
      await d.button(`Rename Bb${tag}`).waitFor();
      await quiet(page);
      const hidden = await hiddenButtons(d);
      check(say(`the category question's buttons are in view once the list has loaded (${tag}px)`), hidden.length === 0, hidden.join());

      // Their new name moves the row to the end of a list that no longer fits.
      const [mine] = (await other.data()).categories.filter((c) => c.name === `Aa${tag}` || c.name === `Bb${tag}`);
      await d.button(`Rename ${mine.name}`).click();
      await d.sheet.getByLabel(`New name for ${mine.name}`).fill("Mine");
      await other.rename(mine.id, `Zz${tag}`);
      await page.keyboard.press("Enter");
      await d.button("Use my name").waitFor();
      await d.sheet.getByLabel(`New name for Zz${tag}`).waitFor();
      await quiet(page);
      const below = await hiddenButtons(d, "li [role=alert] button");
      check(say(`and so are a rename's, when their name moves the row (${tag}px)`), below.length === 0, below.join());
    });
  }

  await open(DESKTOP, async (page, d) => {
    const { id } = await category("Tools");
    const sent = writes(page, `/categories/${id}`, "PATCH");
    await d.manage();
    await d.button("Rename Tools").click();
    await d.sheet.getByLabel("New name for Tools").fill("Slowly");
    const slow = await hold(page, "/products", "GET");
    await page.keyboard.press("Enter");
    await d.toast("Renamed to Slowly");
    await slow.started;
    await page.keyboard.press("Enter"); // opens it again, before the list has loaded
    const field = await d.sheet.getByRole("textbox").first().inputValue();
    await slow.release();
    await quiet(page);
    await page.keyboard.press("Enter");
    await quiet(page);
    check(say("a rename opened again before the list has loaded starts from the new name, and blames nobody"), field === "Slowly" && (await d.alert("It is now called").count()) === 0 && (await category("Slowly"))?.id === id && sent.length === 1, `${field}, ${sent.length} sent`);
  });

  await open(DESKTOP, async (page, d) => {
    const active = () => page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
    const opener = page.getByRole("button", { name: "Reset demo data" });
    await d.visit();
    await opener.click();
    await page.getByRole("button", { name: "Cancel" }).focus();
    await page.keyboard.press("Enter");
    check(say("cancelling Reset gives focus back"), (await active()) === "Reset demo data", await active());
    const { dataSetId } = await other.data();
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Reset", exact: true }).focus();
    await page.keyboard.press("Enter");
    await d.toast("Demo data reset.");
    check(say("and so does Reset"), (await active()) === "Reset demo data" && (await other.data()).dataSetId !== dataSetId, await active());
  });

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await page.getByRole("button", { name: "Add product" }).first().click();
    await fates(page, "/products", "lost");
    for (const [label, text] of [["Name", "Focus 1"], ["SKU", "FOC-1"], ["Unit cost (KWD)", "1"], ["Reorder point", "2"]]) await d.sheet.getByLabel(label).fill(text);
    await d.button("Add product").click();
    await d.alert("It may have been saved").waitFor();
    await d.sheet.getByLabel("SKU").fill("FOC-2");
    await d.button("Add product").click();
    await d.button("Add this too").waitFor();
    const slow = await hold(page, "/products", "POST");
    await d.button("Add this too").focus();
    await page.keyboard.press("Enter");
    await slow.started;
    await settled(page);
    const during = await d.active();
    await slow.release();
    await d.sheet.waitFor({ state: "hidden" });
    check(say("Add this too keeps focus on a button of the form, then gives it back"), during === "Saving…" && (await d.focusBecomes("Add product")) && (await other.data()).products.filter((p) => p.sku.startsWith("FOC-")).length === 2, `${during}, then ${await d.active()}`);
  });

  await open(DESKTOP, async (page, d) => {
    // First is saved, its answer lost. Second is refused over it, goes out again by itself, and is held up.
    const sent = [];
    await page.route(`**${API}/products/p_050`, async (route) => {
      if (route.request().method() !== "PATCH") return route.fallback();
      sent.push(route.request().postDataJSON());
      if (sent.length === 2) return route.fallback();
      if (sent.length === 1) await route.fetch();
      await route.abort("failed");
    });
    await d.visit("p_050");
    await d.button("Edit").click();
    for (const name of ["First", "Second"]) {
      await d.sheet.getByLabel("Name").fill(name);
      await d.button("Save changes").click();
      await d.alert("It may have been saved").waitFor();
    }
    await page.reload();
    await d.loaded();
    await quiet(page);
    const doubt = await d.sheet.getByText("It may have been saved").count();
    await d.button("Cancel").click();
    check(say("an edit that can still arrive is called in doubt after a reload, and on Cancel"), sent.length === 3 && doubt === 1 && (await d.toast("No answer came for Second")) && (await get("p_050")).name === "First", `${sent.length} sent, ${doubt} said, ${(await get("p_050")).name}`);
    await d.button("Edit").click();
    check(say("and when it is opened again"), (await d.note("No answer came for Second").count()) === 1);
    await d.button("Cancel").click();
    const late = await other.patch("/products/p_050", sent[2]);
    await page.reload();
    await d.loaded();
    await d.button("Edit").click();
    check(say("once it has arrived, the page shows it and nothing is left in doubt"), late.status === 200 && (await get("p_050")).name === "Second" && (await d.sheet.getByLabel("Name").inputValue()) === "Second" && (await d.note("No answer came").count()) === 0, `${late.status}, ${(await get("p_050")).name}`);
  });

  await open(DESKTOP, async (page, d) => {
    await d.manage();
    const { id } = await category("Safety");
    const sent = writes(page, `/categories/${id}`, "PATCH");
    await d.button("Rename Safety").click();
    await d.sheet.getByLabel("New name for Safety").fill("Held");
    await page.evaluate(() => {
      window.opened = 0;
      new MutationObserver((changes) => {
        for (const { addedNodes } of changes) for (const node of addedNodes) if (node instanceof Element && (node.matches("form") || node.querySelector("form"))) window.opened++;
      }).observe(document.querySelector("[role=dialog]"), { childList: true, subtree: true });
    });
    await PRESSES["Enter held down"](page, d.sheet.getByLabel("New name for Safety"));
    await quiet(page);
    const opened = await page.evaluate(() => window.opened);
    check(say("Enter held down on a rename saves it once and doesn't open it again"), sent.length === 1 && opened === 0 && !!(await category("Held")), `${sent.length} sent, opened ${opened} times`);
  });

  await open(DESKTOP, async (page, d) => {
    const { version } = await get("p_051");
    const sent = writes(page, "/products/p_051", "PATCH");
    await d.visit("p_051");
    await d.button("Edit").click();
    await d.button("Save changes").click();
    await d.button("Edit").waitFor();
    await quiet(page);
    check(say("an edit with nothing changed closes, sends nothing and claims nothing"), sent.length === 0 && (await get("p_051")).version === version && (await page.locator("[data-toast]").count()) === 0, `${sent.length} sent`);
  });

  await open(DESKTOP, async (page, d) => {
    const { id, version } = await category("Kitchen");
    await d.manage();
    await d.button("Rename Kitchen").click();
    await d.sheet.getByLabel("New name for Kitchen").fill("Mine");
    await other.rename(id, "Theirs");
    await page.keyboard.press("Enter");
    await d.alert("It is now called Theirs").waitFor();
    await d.sheet.getByLabel("New name for Theirs").fill("Mine, edited");
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Enter");
      await quiet(page);
    }
    const now = (await other.data()).categories.find((c) => c.id === id);
    check(say("editing the name after a conflict still doesn't replace a colleague's"), now.name === "Theirs" && now.version === version + 1 && (await d.button("Use my name").count()) === 1, `${now.name}, v${now.version}`);
    await d.choose("Use my name");
    await d.toast("Renamed to Mine, edited");
    check(say("until Use my name is pressed"), (await other.data()).categories.find((c) => c.id === id).name === "Mine, edited");
  });

  // Last: it resets the data.
  await open(DESKTOP, async (page, d) => {
    await d.visit("p_052");
    await d.amount().fill("8");
    await other.reset();
    const { level } = await get("p_052");
    await page.reload();
    await d.button("Use it here").waitFor();
    await fates(page, "/products/p_052/movements", "never");
    await d.amount().fill("7");
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await d.amount().fill("9");
    await d.button("Record").click();
    await d.alert("Not recorded: Received 7").waitFor();
    await quiet(page);
    check(say("Use it here waits while the form has an entry to tell of"), (await d.note("Received 8").count()) === 1 && (await d.button("Use it here").count()) === 0);
    await d.button("Dismiss").focus();
    await page.keyboard.press("Enter");
    check(say("and is offered once that is dealt with, with focus on nothing Enter presses"), (await d.button("Use it here").count()) === 1 && (await actionInFocus(page)) === "" && (await get("p_052")).level === level + 9, `${await actionInFocus(page)}; ${level} → ${(await get("p_052")).level}`);
  });
}

/** Filters and sorting answer to every deliberate click, also while the list is still sliding, and only to those. */
async function motionChecks(open, other, check) {
  const rowOf = (page, id) => page.locator(`main a[href*="product=${id}"]`).filter({ visible: true }).first();
  for (const motion of [true, false])
    for (const size of [DESKTOP, MOBILE]) {
      const touch = size.width < 768;
      const say = (text) => `stockroom motion ${motion ? "on" : "reduced"}, ${size.width}px: ${text}`;
      await open(size, async (page, d) => {
        await d.visit();
        const chip = (name) => page.getByRole("button", { name: new RegExp(`^${name} \\d`) });
        const press = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
        const status = () => new URL(page.url()).searchParams.get("status") ?? "all";
        const results = [];
        for (const gap of [300, 600, 900, 1100]) {
          await chip("Low").click();
          await page.waitForTimeout(1500);
          const [all, low] = [await chip("All").boundingBox(), await chip("Low").boundingBox()];
          await press(all.x + all.width - 6, all.y + 20);
          await page.waitForTimeout(gap);
          await press(low.x + 6, low.y + 20);
          await page.waitForTimeout(300);
          results.push(`${gap}: ${status()}`);
        }
        check(say("a filter next to the one just pressed applies, 300 to 1100 ms later"), results.every((r) => r.endsWith("low")), results.join(", "));

        const far = [];
        for (const gap of [200, 250, 350, 450]) {
          await chip("All").click();
          await page.waitForTimeout(1200);
          const [low, out] = [await centre(chip("Low")), await centre(chip("Out"))];
          await press(low.x, low.y);
          await page.waitForTimeout(gap);
          await press(out.x, out.y);
          await page.waitForTimeout(300);
          far.push(`${gap}: ${status()}`);
        }
        check(say("so does one further away, while the list is still sliding"), far.every((r) => r.endsWith("out")), far.join(", "));
        check(say("and the list shows it"), await settles(page.waitForFunction(() => [...document.querySelectorAll("main a[href*='product=']")].filter((a) => a.checkVisibility()).length > 0, null, { timeout: 3000 })) && (await chip("Out").getAttribute("aria-pressed")) === "true");

        await chip("All").click();
        await page.waitForTimeout(250);
        const add = await centre(page.getByRole("button", { name: "Add product" }).first());
        await press(add.x, add.y);
        const opened = await settles(d.sheet.waitFor({ timeout: 3000 }));
        const clean = await page.evaluate(() => !document.getAnimations().some((a) => a.effect?.pseudoElement?.startsWith("::view-transition")));
        check(say("a sheet opens while the list slides, and no row is drawn over it"), opened && clean, `${opened}, ${clean}`);
      }, { motion });
    }

  for (const motion of [true, false])
    await open(DESKTOP, async (page, d) => {
      const say = (text) => `stockroom motion ${motion ? "on" : "reduced"}: ${text}`;
      await d.visit();
      const head = (name) => page.getByRole("columnheader").getByRole("button", { name });
      const at = await centre(head("Level"));
      const days = await centre(head("Days left"));
      const sort = () => new URL(page.url()).search;
      await page.mouse.click(at.x, at.y);
      await page.waitForTimeout(250);
      await page.mouse.click(days.x, days.y);
      await page.waitForTimeout(1500);
      check(say("another heading sorts 250 ms after the first"), sort().includes("sort=days"), sort());
      await page.mouse.click(at.x, at.y);
      await page.waitForTimeout(1500);
      const once = sort();
      await page.mouse.click(days.x, days.y);
      await page.waitForTimeout(1500);
      await page.mouse.click(at.x, at.y);
      await page.waitForTimeout(250);
      // One more click, counted as the second: `click` with a count of 2 would send two.
      await page.mouse.down({ clickCount: 2 });
      await page.mouse.up({ clickCount: 2 });
      await page.waitForTimeout(500);
      check(say("a double click on a heading sorts by it once"), sort() === once, `${once} and ${sort()}`);
      await page.waitForTimeout(700);
      await page.mouse.click(at.x, at.y);
      await page.waitForTimeout(500);
      check(say("pressed again later, it turns the order round"), sort() !== once, sort());
    }, { motion });

  // The still moment before the rows slide, when the browser sends every click to <html>. A slow computer makes it
  // long; here it lasts half a second every time.
  for (const size of [DESKTOP, MOBILE])
    await open(size, async (page, d) => {
      const press = ({ x, y }) => (size.width < 768 ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
      await d.visit();
      const chip = (name) => page.getByRole("button", { name: new RegExp(`^${name} \\d`) });
      const [all, lowBox] = [await chip("All").boundingBox(), await chip("Low").boundingBox()];
      const edges = [{ x: all.x + all.width - 6, y: all.y + 20 }, { x: lowBox.x + 6, y: lowBox.y + 20 }];
      const far = [await centre(chip("Low")), await centre(chip("Out"))];
      await page.evaluate(() => {
        const start = document.startViewTransition;
        document.startViewTransition = (update) =>
          start.call(document, async () => {
            await new Promise((r) => setTimeout(r, 500));
            update();
          });
        addEventListener("click", (e) => (window.__still ??= []).push(e.isTrusted && e.target === document.documentElement), true);
      });
      for (const [what, first, [one, two], wanted] of [["a filter", "All", far, "out"], ["the filter next to the first one", "Out", edges, "low"]]) {
        const results = [];
        let still = 0;
        for (const gap of [150, 250, 350]) {
          await chip(first).click();
          await page.waitForTimeout(1800);
          await page.evaluate(() => (window.__still = []));
          await press(one);
          await page.waitForTimeout(gap);
          await press(two);
          await settles(page.waitForFunction((status) => new URLSearchParams(location.search).get("status") === status, wanted, { timeout: 4000 }));
          await page.waitForTimeout(300);
          if (await page.evaluate(() => window.__still.some(Boolean))) still++;
          results.push(`${gap}: ${new URL(page.url()).searchParams.get("status")}`);
        }
        // Playwright's taps wait for the next frame, so they come just after that moment and not in it.
        check(`stockroom motion on, ${size.width}px: ${what} pressed while the browser is taking its pictures still applies`, (size.width < 768 || still > 0) && results.every((r) => r.endsWith(wanted)), `${still} fell in that moment; ${results.join(", ")}`);
      }
    }, { motion: true });

  // The same moment, with presses of a normal length, and with several presses in it.
  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await page.evaluate(() => {
      const start = document.startViewTransition;
      document.startViewTransition = (update) =>
        start.call(document, async () => {
          await new Promise((r) => setTimeout(r, 500));
          update();
        });
      addEventListener("pointerdown", (e) => (window.__downs ??= []).push(e.target === document.documentElement), true);
      addEventListener("pointerup", (e) => (window.__ups ??= []).push(e.target === document.documentElement), true);
    });
    const chip = (name) => page.getByRole("button", { name: new RegExp(`^${name} \\d`) });
    const head = (name) => page.getByRole("columnheader").getByRole("button", { name });
    const [all, low, out] = await Promise.all([chip("All"), chip("Low"), chip("Out")].map(centre));
    const params = () => new URL(page.url()).search;
    const arrives = (wanted) => settles(page.waitForFunction((w) => location.search === w, wanted, { timeout: 5000 }));
    // Straight to the browser: Playwright's own mouse waits for the next frame, and there is none in that moment.
    const cdp = await page.context().newCDPSession(page);
    const raw = (type, { x, y }) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
    const straddles = [];
    for (const [one, two, wanted] of [[chip("Low"), chip("Out"), "?status=out"], [head("Level"), head("Value"), "?status=out&sort=value"]]) {
      // Measured each time: the columns change width with what is in them.
      const [first, second] = [await centre(one), await centre(two)];
      await page.mouse.click(first.x, first.y);
      await page.evaluate(() => (window.__downs = window.__ups = undefined));
      await page.waitForTimeout(250);
      const down = raw("mousePressed", second);
      // Until the page can be pressed again.
      await page.waitForFunction(({ x, y }) => document.elementFromPoint(x, y) !== document.documentElement, second);
      await page.waitForTimeout(100);
      await Promise.all([down, raw("mouseReleased", second)]);
      await arrives(wanted);
      await page.waitForTimeout(1200);
      straddles.push(`${params()} (${await page.evaluate(() => `${window.__downs} to ${window.__ups}`)})`);
    }
    check("stockroom motion on: a press that begins in that moment and ends after it applies", straddles[0].startsWith("?status=out (true to false") && /sort=value.* \(true to false/.test(straddles[1]), straddles.join(", "));

    await page.mouse.click(all.x, all.y);
    await page.waitForTimeout(1800);
    await head("Level").click();
    await page.waitForTimeout(1800);
    const value = await centre(head("Value"));
    for (const { x, y } of [low, out, value]) {
      await page.mouse.click(x, y);
      await page.waitForTimeout(80);
    }
    await settles(page.waitForFunction(() => /status=out/.test(location.search) && /sort=value/.test(location.search), null, { timeout: 6000 }));
    await page.waitForTimeout(400);
    check("stockroom motion on: three presses in that moment all count, in order", /status=out/.test(params()) && /sort=value/.test(params()), params());

    const [sorted, elsewhere] = [new URLSearchParams(params()).get("sort"), await centre(head("Level"))];
    await page.mouse.click(low.x, low.y);
    await page.waitForTimeout(150);
    await Promise.all([raw("mousePressed", out), raw("mouseReleased", elsewhere)]);
    await page.waitForTimeout(1800);
    check("stockroom motion on: a press let go of somewhere else does nothing", /status=low/.test(params()) && new URLSearchParams(params()).get("sort") === sorted, params());
  }, { motion: true });

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await page.evaluate(() => {
      const start = document.startViewTransition;
      document.startViewTransition = (update) =>
        start.call(document, async () => {
          await new Promise((r) => setTimeout(r, 500));
          update();
        });
    });
    const row = await centre(page.locator("main a[href*='product=']").filter({ visible: true }).first());
    const cdp = await page.context().newCDPSession(page);
    await page.getByRole("columnheader").getByRole("button", { name: "Level" }).click();
    await page.waitForTimeout(150);
    await Promise.all([1, 2].flatMap((clickCount) => ["mousePressed", "mouseReleased"].map((type) => cdp.send("Input.dispatchMouseEvent", { type, ...row, button: "left", clickCount }))));
    await d.sheet.waitFor();
    await d.loaded();
    await pause(page);
    await d.button("Close").click();
    const closed = await settles(d.sheet.waitFor({ state: "detached", timeout: 3000 }));
    await page.waitForTimeout(500);
    check("stockroom motion on: a row double-clicked in that moment opens once, and one Close closes it", closed && (await d.sheet.count()) === 0, page.url());
  }, { motion: true });

  // Before that moment the page can still be pressed, though the change before hasn't been made yet: here for 300 ms.
  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await page.evaluate(() => {
      document.startViewTransition = (update) => {
        const done = new Promise((r) => setTimeout(r, 300)).then(update);
        return { ready: done, updateCallbackDone: done, finished: done, skipTransition: () => {} };
      };
    });
    const chip = (name) => page.getByRole("button", { name: new RegExp(`^${name} \\d`) });
    const head = (name) => page.getByRole("columnheader").getByRole("button", { name });
    const points = await Promise.all([chip("Low"), chip("Out"), head("Value")].map(centre));
    for (const { x, y } of points) {
      await page.mouse.click(x, y);
      await page.waitForTimeout(40);
    }
    await page.getByLabel("Search by name or SKU").fill("a");
    await page.waitForTimeout(900);
    const { search } = new URL(page.url());
    check("stockroom motion on: changes asked for before the last one is made all count", search.includes("status=out") && search.includes("sort=value") && search.includes("q=a"), search);
    await chip("Low").click();
    await chip("All").click();
    await page.waitForTimeout(900);
    check("stockroom motion on: also one that goes back to what is still shown", !page.url().includes("status="), page.url());
  }, { motion: true });

  // On a slow computer the page can also say, in that moment, that there is nothing at a spot but <html>.
  // It rarely lasts until the guard looks, so here it is made to: for two rounds of 17 looks after every change.
  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await page.evaluate(() => {
      const start = document.startViewTransition;
      const at = document.elementFromPoint;
      let left = 0;
      window.__unseen = 0;
      document.startViewTransition = function (update) {
        left = 34;
        return start.call(document, update);
      };
      document.elementFromPoint = function (x, y) {
        if (left === 0) return at.call(document, x, y);
        left--;
        window.__unseen++;
        return document.documentElement;
      };
    });
    const chip = (name) => page.getByRole("button", { name: new RegExp(`^${name} \\d`) });
    await chip("Out").click();
    await page.waitForTimeout(1500);
    const [all, low] = [await chip("All").boundingBox(), await chip("Low").boundingBox()];
    await page.evaluate(() => (window.__unseen = 0));
    await page.mouse.click(all.x + all.width - 6, all.y + 20);
    // The guard looks at 17 points every 100 ms; then once more at the real page.
    await settles(page.waitForFunction(() => window.__unseen === 34, null, { timeout: 5000 }));
    await page.waitForTimeout(150);
    const looks = await page.evaluate(() => window.__unseen);
    await page.mouse.click(low.x + 6, low.y + 20);
    await page.waitForTimeout(500);
    const status = new URL(page.url()).searchParams.get("status");
    check("stockroom motion on: buttons the page couldn't see for a moment don't count as new", looks > 0 && status === "low", `${looks} looks, ${status}`);
  }, { motion: true });

  // What the guard is for still holds while things move.
  const tall = { width: 412, height: 915 };
  await open(tall, async (page, d) => {
    const id = "p_034";
    await d.visit(id);
    await d.amount().fill("24");
    await d.close();
    const { level } = (await other.product(id)).product;
    await rowOf(page, id).click();
    await d.button("Record").waitFor();
    await page.waitForTimeout(1000);
    const point = await centre(d.button("Record"));
    await d.close();
    await page.waitForTimeout(1000);
    await rowOf(page, id).evaluate((link, y) => {
      const r = link.getBoundingClientRect();
      window.scrollBy(0, r.top + r.height / 2 - y);
    }, point.y);
    await pause(page);
    await twiceAt(page, point, 400, true);
    await d.sheet.waitFor();
    await quiet(page);
    await page.waitForTimeout(500);
    const now = (await other.product(id)).product.level;
    check("stockroom motion on: a row tapped twice doesn't press Record as the sheet slides in", now === level && (await d.amount().inputValue()) === "24", `${level} → ${now}`);
  }, { motion: true });
}

/** Close goes back once, however fast it is pressed and however slow the page is. */
async function closeTwiceChecks(open, other, check) {
  const say = (text) => `stockroom Close twice: ${text}`;
  for (const motion of [true, false])
    for (const size of [DESKTOP, MOBILE])
      await open(size, async (page, d) => {
        const touch = size.width < 768;
        const cdp = await page.context().newCDPSession(page);
        await d.visit();
        const here = new URL(page.url()).origin;
        const left = [];
        for (const [rate, gap] of [[1, 0], [1, 0], [1, 10], [1, 20], [1, 80], [6, 0], [6, 60], [6, 100], [6, 150]]) {
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
          await page.goto(`${here}/`);
          await d.visit();
          await d.pick("p_001");
          await d.loaded();
          await d.amount().fill("7");
          await page.waitForTimeout(motion ? 800 : 300);
          const { x, y } = await centre(d.button("Close"));
          await cdp.send("Emulation.setCPUThrottlingRate", { rate });
          const one = () =>
            touch
              ? [cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }), cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })]
              : ["mousePressed", "mouseReleased"].map((type) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }));
          const sent = one();
          if (gap) await page.waitForTimeout(gap);
          sent.push(...one());
          await Promise.all(sent);
          await page.waitForTimeout(rate > 1 ? 1500 : 700);
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
          const at = new URL(page.url());
          if (at.pathname !== "/prototypes/stockroom" || at.search !== "" || (await d.sheet.count()) > 0) left.push(`×${rate} ${gap} ms: ${at.pathname}${at.search}`);
        }
        const name = `${size.width}px, motion ${motion ? "on" : "reduced"}`;
        check(say(`stays in Stockroom, 0 to 150 ms apart, also on a slow computer (${name})`), left.length === 0, left.join("; "));
        await pause(page);
        await d.pick("p_002");
        await d.loaded();
        await d.close("Close");
        await pause(page);
        await d.pick("p_001");
        await d.loaded();
        const kept = await d.amount().inputValue();
        await d.close("Back");
        check(say(`the next sheets still close, by Close and by Back, and what was typed is kept (${name})`), new URL(page.url()).search === "" && kept === "7", `${page.url()}, ${kept}`);
      }, { motion });
}

/** Holds the first request only; the rest go on. */
async function holdFirst(page, path, method, { arrive }) {
  let release;
  let arrived;
  const gate = new Promise((r) => (release = r));
  const started = new Promise((r) => (arrived = r));
  let n = 0;
  await page.route(`**${API}${path}`, async (route) => {
    if (route.request().method() !== method || n++ > 0) return route.fallback();
    const response = arrive ? await route.fetch() : null;
    arrived();
    await gate;
    await (response ? route.fulfill({ response }) : route.abort("failed")).catch(() => {});
  });
  return { started, release };
}

/** An answer that comes after its entry was settled adds nothing false. */
async function lateNewsChecks(open, other, check) {
  const say = (text) => `stockroom late news: ${text}`;
  const toasts = (page) =>
    page.evaluate(() => {
      window.__toasts = [];
      new MutationObserver(() => {
        const text = document.querySelector("[data-toast]")?.textContent;
        if (text && window.__toasts.at(-1) !== text) window.__toasts.push(text);
      }).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
  const heard = (page) => page.evaluate(() => window.__toasts);
  const doubt = (list) => list.filter((t) => /No answer|may have been/.test(t));
  const fill = async (d, name) => {
    await d.sheet.getByLabel("Name").fill(name);
    await d.sheet.getByLabel("SKU").fill(`L-${name}`);
    await d.sheet.getByLabel("Unit cost (KWD)").fill("1.10");
    await d.sheet.getByLabel("Reorder point").fill("2");
    await d.button("Add product").click();
  };
  const adding = async (page) => {
    await pause(page);
    await page.getByRole("button", { name: "Add product" }).first().click();
  };

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await toasts(page);
    await adding(page);
    const first = await holdFirst(page, "/products", "POST", { arrive: false });
    await fill(d, "Alpha");
    await first.started;
    await d.button("Cancel").click();
    await adding(page);
    await fill(d, "Beta");
    await d.toast("Not added: Alpha");
    first.release();
    await page.waitForTimeout(700);
    const list = await heard(page);
    const names = (await other.data()).products.map((p) => p.name);
    check(say("a product said not to be added isn't said to be in doubt afterwards"), doubt(list).length === 0 && names.includes("Beta") && !names.includes("Alpha") && (await page.getByRole("note").filter({ hasText: "Alpha" }).count()) === 1, list.join(" | "));
  });

  await open(DESKTOP, async (page, d) => {
    const id = "p_035";
    await d.visit(id);
    await toasts(page);
    const first = await holdFirst(page, `/products/${id}`, "PATCH", { arrive: false });
    for (const name of ["First name", "Second name"]) {
      await pause(page);
      await d.button("Edit").click();
      await d.sheet.getByLabel("Name").fill(name);
      await d.button("Save changes").click();
      if (name === "First name") {
        await first.started;
        await d.button("Cancel").click();
      }
    }
    await d.toast("Saved Second name");
    first.release();
    await page.waitForTimeout(700);
    const list = await heard(page);
    check(say("nor is an edit that a later one replaced"), doubt(list).length === 0 && (await other.product(id)).product.name === "Second name", list.join(" | "));
  });

  await open(DESKTOP, async (page, d) => {
    await d.manage();
    await toasts(page);
    const { id } = (await other.data()).categories.find((c) => c.name === "Kitchen");
    const first = await holdFirst(page, `/categories/${id}`, "PATCH", { arrive: false });
    for (const name of ["One", "Two"]) {
      await pause(page);
      await d.button("Rename Kitchen").click();
      await d.sheet.getByLabel("New name for Kitchen").fill(name);
      await d.button("Save").click();
      if (name === "One") {
        await first.started;
        await d.button("Cancel").click();
      }
    }
    await d.toast("Renamed to Two");
    first.release();
    await page.waitForTimeout(700);
    const list = await heard(page);
    check(say("nor is a rename"), doubt(list).length === 0 && (await other.category(id)).name === "Two", list.join(" | "));
  });

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await toasts(page);
    const sent = writes(page, "/products");
    // First in line, so it is asked first: the second copy arrives, and its answer is lost once the first one's has come.
    let release;
    const gate = new Promise((r) => (release = r));
    const first = await holdFirst(page, "/products", "POST", { arrive: true });
    await adding(page);
    await fill(d, "Gamma");
    await first.started;
    await d.button("Cancel").click();
    await page.route(`**${API}/products`, async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      await route.fetch();
      await gate;
      await route.abort("failed");
    });
    await adding(page);
    await fill(d, "Gamma");
    await page.waitForTimeout(300);
    first.release();
    await d.toast("Added Gamma before you cancelled");
    release();
    await page.waitForTimeout(700);
    const list = await heard(page);
    const inDoubt = await page.getByText("It may have been saved").count();
    const made = (await other.data()).products.filter((p) => p.name === "Gamma").length;
    check(say("a product known to be added isn't in doubt when a second copy's answer is lost, and its form closes"), doubt(list).length === 0 && inDoubt === 0 && made === 1 && sent.length === 2 && (await d.sheet.count()) === 0, `${list.join(" | ")}; ${inDoubt} in doubt, ${made} made, ${sent.length} sent, ${await d.sheet.count()} open`);
  });

  /** Answers each POST in turn: "never" (it doesn't arrive), or a fate held until its turn is let go. */
  const inTurn = async (page, ...list) => {
    const turns = list.map(([fate]) => {
      let go;
      const gate = new Promise((r) => (go = r));
      return { fate, gate, go };
    });
    let n = 0;
    await page.route(`**${API}/products`, async (route) => {
      const turn = route.request().method() === "POST" ? turns[n++] : undefined;
      if (!turn) return route.fallback();
      if (turn.fate === "never") return route.abort("failed");
      const response = await route.fetch();
      await turn.gate;
      await (turn.fate === "lost" ? route.abort("failed") : route.fulfill({ response })).catch(() => {});
    });
    return turns.map((turn) => turn.go);
  };

  await open(DESKTOP, async (page, d) => {
    await d.visit();
    const [, first, second] = await inTurn(page, ["never"], ["answered"], ["lost"]);
    const sent = writes(page, "/products");
    await adding(page);
    await fill(d, "Delta");
    await d.alert("It may have been saved").waitFor();
    await fill(d, "Epsilon");
    await page.waitForTimeout(400);
    await d.button("Cancel").click();
    await adding(page);
    await fill(d, "Epsilon");
    await page.waitForTimeout(400);
    first();
    await d.toast("Not added: Delta");
    second();
    await d.sheet.waitFor({ state: "detached" });
    await page.waitForTimeout(400);
    const notice = page.getByRole("note").filter({ hasText: "Delta" });
    const made = (await other.data()).products.map((p) => p.name).filter((name) => /Delta|Epsilon/.test(name));
    check(say("news of another one that wasn't added stays when the form closes for that reason"), (await notice.count()) === 1 && sent.length === 3 && made.join() === "Epsilon", `${await notice.count()} notices, ${sent.length} sent, made ${made.join()}`);
  });

  await open(DESKTOP, async (page, d) => {
    const { sku } = (await other.product("p_001")).product;
    await d.visit();
    const [first, second] = await inTurn(page, ["answered"], ["answered"]);
    const taken = async () => {
      await adding(page);
      await d.sheet.getByLabel("Name").fill("Taken");
      await d.sheet.getByLabel("SKU").fill(sku);
      await d.sheet.getByLabel("Unit cost (KWD)").fill("1.10");
      await d.sheet.getByLabel("Reorder point").fill("2");
      await d.button("Add product").click();
      await page.waitForTimeout(400);
    };
    await taken();
    await d.button("Cancel").click();
    await taken();
    first();
    await d.toast("Not saved: Taken");
    second();
    const there = await settles(page.waitForFunction((value) => document.activeElement?.matches("input") && document.activeElement.value === value, sku, { timeout: 3000 }));
    check(say("a refusal heard twice still puts focus on the field it is about"), there, await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 100)));
  });

  await open(DESKTOP, async (page, d) => {
    const id = "p_036";
    const count = async (n) => {
      await d.sheet.getByText("Counted", { exact: true }).click();
      await d.amount("Counted level").fill(String(n));
    };
    await d.visit(id);
    await count(14);
    await other.reset();
    await page.reload();
    await d.button("Use it here").waitFor();
    await fates(page, `/products/${id}/movements`, "lost");
    await count(14);
    await d.button("Record").click();
    await d.alert("It may have been recorded").waitFor();
    await quiet(page);
    await d.amount("Counted level").fill("");
    await d.choose("Use it here");
    const sent = writes(page, `/products/${id}/movements`);
    await d.button("Record").click();
    const told = await settles(d.alert("Already recorded: Counted 14").waitFor({ timeout: 5000 }));
    const { product, movements } = await other.product(id);
    check(say("a count without an answer is told of, also when the same one from before a reset is used"), told && sent.length === 1 && product.level === 14 && movements.filter((m) => m.countedLevel === 14).length === 1, `told: ${told}, ${sent.length} sent, level ${product.level}`);
  });
}

/** When what had focus goes away, focus goes to the list's heading. */
async function keptFocusChecks(open, other, check) {
  const at = (page) => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
  const lands = (page) => settles(page.waitForFunction(() => document.activeElement?.id === "products-heading", null, { timeout: 3000 }));
  for (const motion of [true, false])
    for (const size of [DESKTOP, MOBILE]) {
      const say = (text) => `stockroom kept focus, ${size.width}px, motion ${motion ? "on" : "reduced"}: ${text}`;
      await other.reset();
      for (const elsewhere of [false, true])
        await open(size, async (page, d) => {
          await d.visit();
          await page.getByRole("button", { name: /^Low \d/ }).click();
          await page.waitForTimeout(800);
          const row = page.locator("main a[href*='product=']").filter({ visible: true }).first();
          const href = await row.getAttribute("href");
          await row.focus();
          await page.keyboard.press("Enter");
          await d.loaded();
          await d.amount().fill("500");
          const slow = await hold(page, "/products", "GET");
          await d.button("Record").click();
          await d.toast("Received 500");
          await d.close();
          await settles(page.waitForFunction((h) => document.activeElement?.getAttribute("href") === h, href, { timeout: 3000 }));
          const before = await page.evaluate(() => document.activeElement?.getAttribute("href"));
          if (elsewhere) await page.mouse.click(3, size.height - 3);
          await slow.release();
          await page.locator(`main a[href="${href}"]`).first().waitFor({ state: "detached" });
          if (elsewhere) {
            await page.waitForTimeout(400);
            check(say("a row that goes doesn't take focus from someone who clicked elsewhere"), before === href && (await at(page)) === "BODY", `${before}, ${await at(page)}`);
          } else check(say("a row that leaves the list after its sheet closed hands focus on"), before === href && (await lands(page)), `${before}, ${await at(page)}`);
        }, { motion });

      await open(size, async (page, d) => {
        await d.visit();
        await page.getByLabel("Search by name or SKU").fill("zzzz");
        await page.getByRole("button", { name: "Clear filters" }).focus();
        await page.keyboard.press("Enter");
        check(say("so does Clear filters"), await lands(page), await at(page));
        await page.waitForTimeout(500);
        let broken = true;
        await page.route(`**${API}/products`, (route) => (broken && route.request().method() === "GET" ? route.abort("failed") : route.fallback()));
        await page.reload();
        const again = page.getByRole("button", { name: "Try again" });
        await again.focus();
        await page.keyboard.press("Enter");
        await quiet(page);
        const stays = await settles(page.waitForFunction(() => document.activeElement?.textContent === "Try again", null, { timeout: 3000 }));
        broken = false;
        await page.keyboard.press("Enter");
        check(say("and Try again, which keeps it while it fails"), stays && (await lands(page)), `${stays}, ${await at(page)}`);
      }, { motion });
    }
}

/** The second half of a double click on Record or Add finds the form saved and empty, and says nothing. */
async function tapTwiceChecks(open, other, check) {
  for (const motion of [true, false])
    for (const [size, id] of [[SIZES[0], motion ? "p_040" : "p_041"], [DESKTOP, motion ? "p_042" : "p_043"]]) {
      const say = (text) => `stockroom double press, ${size.width}px, motion ${motion ? "on" : "reduced"}: ${text}`;
      const touch = size.width < 768;
      await open(size, async (page, d) => {
        await d.visit(id);
        const start = await d.level();
        const errors = () => d.sheet.getByText(/^Enter a /).count();
        await d.amount().fill("5");
        await d.button("Record").scrollIntoViewIfNeeded();
        await twiceAt(page, await centre(d.button("Record")), 250, touch);
        await d.toast("Received 5");
        await quiet(page);
        await page.waitForTimeout(300);
        const level = (await other.product(id)).product.level;
        check(say("Record saves once, without an error after it"), (await errors()) === 0 && level === start + 5, `${await errors()} errors, ${start} → ${level}`);
        await pause(page);
        await d.button("Record").click();
        check(say("pressed later with nothing typed, it says what is missing"), await settles(d.sheet.getByText(/^Enter a /).waitFor({ timeout: 3000 })));

        await d.manage();
        const name = `Twice ${id}`;
        await d.sheet.getByLabel("New category").fill(name);
        await d.button("Add").scrollIntoViewIfNeeded();
        await page.waitForTimeout(500);
        await twiceAt(page, await centre(d.button("Add")), 250, touch);
        await d.button(`Rename ${name}`).waitFor();
        await quiet(page);
        await page.waitForTimeout(300);
        const made = (await other.data()).categories.filter((c) => c.name === name).length;
        check(say("Add adds a category once, without an error after it"), (await errors()) === 0 && made === 1, `${await errors()} errors, ${made} added`);
      }, { motion });
    }
}

/**
 * Sign out pressed while a delivery is being saved. The page is on its way to the
 * sign-in page, but still there when the answer comes: what it says must also be
 * there if the sign-out fails and the page comes back, and gone if it worked.
 */
async function leavingChecks(open, other, check) {
  const say = (text) => `stockroom leaving: ${text}`;
  const levelOf = async (id) => (await other.product(id)).product.level;
  const RECORDED = /^Recorded: Received 24 × /;
  const pageNote = (page) => page.locator("main").getByRole("note").filter({ hasText: RECORDED });
  const toasts = (page, text) => page.locator("[data-toast]", { hasText: text }).count();
  /** Presses Sign out and holds its answer: the page is leaving, and still there. Returns what lets it go. */
  const signOutSlowly = async (page, then) => {
    let go;
    const gate = new Promise((r) => (go = r));
    await page.route("**/api/auth/logout", async (route) => {
      await gate;
      await then(route).catch(() => {});
    });
    const tried = page.waitForRequest("**/api/auth/logout");
    await page.locator('form[action="/api/auth/logout"]').evaluate((form) => form.requestSubmit());
    await tried;
    return go;
  };
  const unreachable = (route) => route.abort("failed");
  /**
   * The page has taken an answer once it asks for the products again. Watched from
   * outside: Playwright reads nothing from a page whose navigation is being held.
   */
  const taken = (page) => page.waitForRequest((r) => r.method() === "GET" && r.url().includes(`${API}/products`), { timeout: 10_000 });
  /** The browser's own error page is shown: open the page again, as from the address bar. */
  const comeBack = async (page, d, id) => {
    // The failed navigation can end the wait itself; either way the error page is there a moment later.
    await page.waitForURL(/^chrome-error:/, { waitUntil: "commit" }).catch(() => {});
    await page.waitForTimeout(500);
    await d.visit(id);
    if (id) await d.loaded();
    await quiet(page);
  };

  // A delivery saved late, and a sign-out that then fails, in both ways a page can come back.
  const failures = {
    "that can't reach Trail": { answer: unreachable, back: (page, d, id) => comeBack(page, d, id) },
    "refused with an error page": {
      answer: (route) => route.fulfill({ status: 503, contentType: "text/html", body: "<h1>Closed</h1>" }),
      back: async (page, d) => {
        await page.waitForURL("**/api/auth/logout");
        await page.goBack();
        await d.loaded();
        await quiet(page);
      },
    },
  };
  for (const [i, [how, { answer, back }]] of Object.entries(failures).entries()) {
    const id = `p_05${i}`;
    await open(DESKTOP, async (page, d) => {
      await d.visit(id);
      const start = await levelOf(id);
      const sent = writes(page, `/products/${id}/movements`);
      const slow = await hold(page, `/products/${id}/movements`, "POST");
      await d.amount().fill("24");
      await d.button("Record").click();
      await slow.started;
      await settled(page);
      const early = (await d.sheet.getByText(/Recorded|Received 24 ×/).count()) + (await toasts(page, /Received/));
      check(say(`a sign-out ${how}: nothing says "recorded" before the answer has come`), early === 0 && (await d.button("Saving…").count()) === 1, `${early} said`);
      const fail = await signOutSlowly(page, answer);
      const answered = taken(page);
      await slow.release();
      await answered;
      fail();
      await back(page, d, id);
      const level = await levelOf(id);
      const doubt = await d.sheet.getByText(/not recorded|may have been recorded/i).count();
      check(say(`a sign-out ${how}: the page that comes back says the delivery was recorded`), (await d.alert(RECORDED).count()) === 1 && doubt === 0 && level === start + 24 && (await d.level()) === start + 24, `${await d.alert(RECORDED).count()} notices, ${doubt} doubts, ${start} → ${level}`);
      await pause(page);
      await d.button("Record").click();
      await quiet(page);
      check(say(`a sign-out ${how}: Record pressed again sends nothing, and it counts once`), sent.length === 1 && (await levelOf(id)) === start + 24, `${sent.length} sent, ${start} → ${await levelOf(id)}`);
      await d.choose("Done");
      const gone = (await d.alert(RECORDED).count()) === 0;
      await page.reload();
      await d.loaded();
      check(say(`a sign-out ${how}: once read, the message is gone for good`), gone && (await d.alert(RECORDED).count()) === 0 && (await pageNote(page).count()) === 0 && (await d.amount().inputValue()) === "");
    });
  }

  // The same with the product closed meanwhile: the page says it, and shows where.
  await open(DESKTOP, async (page, d) => {
    await d.visit();
    await d.pick("p_052");
    await d.loaded();
    const start = await levelOf("p_052");
    const slow = await hold(page, "/products/p_052/movements", "POST");
    await d.amount().fill("24");
    await d.button("Record").click();
    await slow.started;
    await d.close();
    const fail = await signOutSlowly(page, unreachable);
    const answered = taken(page);
    await slow.release();
    await answered;
    fail();
    await comeBack(page, d);
    check(say("with the product closed, the page that comes back says it was recorded"), (await pageNote(page).count()) === 1 && (await levelOf("p_052")) === start + 24, `${await pageNote(page).count()} notes`);
    await pageNote(page).getByRole("button", { name: "Show" }).click();
    await d.loaded();
    const shown = await d.alert(RECORDED).count();
    await d.choose("Done");
    await d.close();
    check(say("Show opens the product, and Done ends it there too"), shown === 1 && (await pageNote(page).count()) === 0, `${shown} shown, ${await pageNote(page).count()} notes left`);
  });

  // An entry the server refuses while the page is leaving is never called recorded.
  await open(DESKTOP, async (page, d) => {
    await d.visit("p_053");
    const start = await levelOf("p_053");
    const sent = writes(page, "/products/p_053/movements");
    const slow = await hold(page, "/products/p_053/movements", "POST");
    await d.sheet.getByText("Shipped", { exact: true }).click();
    await d.amount("Quantity shipped").fill("99999");
    await d.button("Record").click();
    await slow.started;
    const fail = await signOutSlowly(page, unreachable);
    // A refusal for too little stock loads the product again.
    const answered = taken(page);
    await slow.release();
    await answered;
    fail();
    await comeBack(page, d, "p_053");
    const claims = (await d.sheet.getByText(/Recorded: |Shipped 99,999 ×/).count()) + (await toasts(page, /Shipped|Recorded/)) + (await pageNote(page).count());
    check(say("a refused entry is not called recorded, and what was typed is kept"), claims === 0 && (await d.amount("Quantity shipped").inputValue()) === "99999" && (await d.note("not recorded yet").count()) === 1 && (await levelOf("p_053")) === start && sent.length === 1, `${claims} claims, ${sent.length} sent, ${start} → ${await levelOf("p_053")}`);
  });

  // One that never reached Trail stays in doubt, and only the user sends it again.
  await open(DESKTOP, async (page, d) => {
    await d.visit("p_054");
    const start = await levelOf("p_054");
    const sent = writes(page, "/products/p_054/movements");
    const slow = await hold(page, "/products/p_054/movements", "POST", { fail: true });
    await d.amount().fill("24");
    await d.button("Record").click();
    await slow.started;
    const fail = await signOutSlowly(page, unreachable);
    await slow.release();
    // Nothing follows a failed send. Taken or not, what the page that comes back says is the same.
    await new Promise((r) => setTimeout(r, 500));
    fail();
    await comeBack(page, d, "p_054");
    await settled(page);
    const claims = (await d.alert(RECORDED).count()) + (await toasts(page, /Received/)) + (await d.sheet.getByText(/not recorded:/i).count());
    check(say("a failed send is neither called recorded nor not recorded, and isn't sent again by itself"), claims === 0 && (await d.alert("No answer came last time").count()) === 1 && sent.length === 1 && (await levelOf("p_054")) === start, `${claims} claims, ${sent.length} sent`);
    await d.button("Record").click();
    const told = await d.toast("Received 24");
    await quiet(page);
    check(say("pressed again by the user, it goes under the same id and counts once"), told && new Set(sent.map((s) => s.requestId)).size === 1 && (await levelOf("p_054")) === start + 24, `${sent.length} sent, ${start} → ${await levelOf("p_054")}`);
  });

  // A sign-out that works: the answer came first, and nothing is left for the next person.
  await open(DESKTOP, async (page, d) => {
    const cookies = await page.context().cookies();
    await d.visit("p_055");
    const start = await levelOf("p_055");
    const sent = writes(page, "/products/p_055/movements");
    const slow = await hold(page, "/products/p_055/movements", "POST");
    await d.amount().fill("24");
    await d.sheet.getByLabel("Note").fill("SECRET-PO");
    await d.button("Record").click();
    await slow.started;
    const leave = await signOutSlowly(page, (route) => route.continue());
    const answered = taken(page);
    await slow.release();
    await answered;
    leave();
    await page.waitForURL(/\/login/);
    await page.getByLabel("Password", { exact: true }).waitFor();
    const kept = await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.includes(":draft:")).map((k) => sessionStorage.getItem(k)).join());
    check(say("signed out after the answer: the sign-in page keeps none of it"), kept === "" && (await levelOf("p_055")) === start + 24, `kept "${kept}"`);
    await page.context().addCookies(cookies.filter((c) => c.name !== "trail_signed_out"));
    await d.visit("p_055");
    await d.loaded();
    await quiet(page);
    // Its note is in the history now, where everyone signed in sees it. Only what the form and the page say is one person's.
    const left = (await d.sheet.getByText(/Recorded: |No answer/).count()) + (await pageNote(page).count()) + ((await d.sheet.getByLabel("Note").inputValue()) === "" ? 0 : 1);
    check(say("and the next person is told nothing of it, with the level right and nothing sent again"), left === 0 && (await d.amount().inputValue()) === "" && (await d.level()) === start + 24 && sent.length === 1, `${left} left, ${sent.length} sent`);
  });

  // A sign-out that works before the answer comes: saved once, and never sent again.
  await open(DESKTOP, async (page, d) => {
    const cookies = await page.context().cookies();
    await d.visit("p_056");
    const start = await levelOf("p_056");
    const sent = writes(page, "/products/p_056/movements");
    const slow = await hold(page, "/products/p_056/movements", "POST");
    await d.amount().fill("24");
    await d.button("Record").click();
    await slow.started;
    await page.locator('form[action="/api/auth/logout"]').evaluate((form) => form.requestSubmit());
    await page.waitForURL(/\/login/);
    await slow.release();
    await page.context().addCookies(cookies.filter((c) => c.name !== "trail_signed_out"));
    await d.visit("p_056");
    await d.loaded();
    await quiet(page);
    const claims = (await d.sheet.getByText(/Recorded: |not recorded|No answer/i).count()) + (await toasts(page, /recorded|Received/i));
    check(say("signed out before the answer: saved once, never sent again, and the level shown is right"), claims === 0 && sent.length === 1 && (await levelOf("p_056")) === start + 24 && (await d.level()) === start + 24, `${claims} claims, ${sent.length} sent, ${start} → ${await levelOf("p_056")}`);
  });
}

export const RELIABILITY_GROUPS = { lostAnswerChecks, unresolvedChecks, refusedChecks, switchingChecks, resetChecks, inputChecks, overlapChecks, signOutChecks, focusChecks, displayChecks, countChecks, unreadableChecks, failedSignOutChecks, leavingChecks, refusedEditChecks, pressChecks, sameKindChecks, reviewChecks, categoryPressChecks, tidyNameChecks, missedChecks, tidyEditChecks, movedButtonChecks, lostEntryChecks, recoverChecks, smallerChecks, openCloseChecks, crossedChecks, motionChecks, closeTwiceChecks, lateNewsChecks, keptFocusChecks, tapTwiceChecks };

/** @param {{ call: Function, check: Function, withPage: Function }} tools */
export async function stockroomReliabilityChecks(browser, url, { check, withPage, call }, groups = Object.values(RELIABILITY_GROUPS)) {
  const other = someoneElse(call);
  for (const group of groups) {
    await other.reset();
    /** Without motion unless asked for: most checks are about what is said and saved. */
    const open = (viewport, fn, { motion = false } = {}) =>
      withPage(browser, { viewport, hasTouch: viewport.width < 768, reducedMotion: motion ? "no-preference" : "reduce" }, async (page, errors) => {
        page.setDefaultTimeout(10_000);
        watchRequests(page);
        await fn(page, driver(page, url));
        // Dropped answers and the API's own refusals are logged as failed loads; anything else is an error.
        const unexpected = errors.filter((e) => !/net::ERR_|status of (400|401|404|408|409|502|503)/.test(e));
        if (unexpected.length > 0) check(`stockroom ${group.name}: no console errors`, false, unexpected.join(" | "));
      });
    await group(open, other, check);
  }
}
