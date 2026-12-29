// Stockroom on a plain-HTTP address that isn't this computer, as a phone sees
// it through `npm run start:lan`. Browsers treat such a page as an insecure
// context and leave out some APIs (`crypto.randomUUID` among them); every
// other check runs on 127.0.0.1, which counts as secure, so it can't see
// that. Recording a movement did nothing there until request-id.mjs.
//
// Nothing leaves this computer: the server still listens on 127.0.0.1 only,
// and the browser is told to resolve the LAN address to it.
import { chromium } from "playwright";
import { LOCAL_HOST, startGatedServer } from "./server.mjs";

/** A private-network address (TRAIL_ORIGIN allows http only for those). */
const LAN_HOST = "192.168.0.2";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const MOVEMENTS = /\/api\/stockroom\/products\/[^/]+\/movements$/;

/**
 * @param {{ root: string, port: number, check: (name: string, ok: boolean, detail?: string) => void }} options
 */
export async function lanChecks({ root, port, check }) {
  const origin = `http://${LAN_HOST}:${port}`;
  const { server, cookie } = await startGatedServer({ root, port, env: { TRAIL_ORIGIN: origin } });
  const browser = await chromium.launch({ args: [`--host-resolver-rules=MAP ${LAN_HOST} ${LOCAL_HOST}`] });
  try {
    const context = await browser.newContext({ viewport: { width: 375, height: 740 }, hasTouch: true, reducedMotion: "reduce" });
    await context.addCookies([{ ...cookie, url: origin }]);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    /** The request id of every movement the page sends, in order. */
    const sent = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && MOVEMENTS.test(new URL(request.url()).pathname)) sent.push(request.postDataJSON()?.requestId);
    });

    await page.goto(`${origin}/prototypes/stockroom`);
    await page.getByText("60 products", { exact: true }).waitFor();
    // Without this the checks below would prove nothing.
    const context_ = await page.evaluate(() => ({ secure: window.isSecureContext, randomUUID: typeof crypto.randomUUID }));
    check("stockroom lan: the page is an insecure context without crypto.randomUUID", context_.secure === false && context_.randomUUID === "undefined", JSON.stringify(context_));

    await page.getByRole("button", { name: "Low", exact: true }).click();
    const link = page.locator("main ul a").first();
    const name = (await link.innerText()).split("\n")[0];
    await link.click();
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("heading", { name: "History" }).waitFor();
    const toast = (text) => page.locator("[data-toast]", { hasText: text }).waitFor({ timeout: 5000 }).then(() => true, () => false);
    const levelIs = (n) => sheet.locator(".text-4xl", { hasText: new RegExp(`^${n}\\b`) }).waitFor({ timeout: 5000 }).then(() => true, () => false);
    const before = Number((await sheet.locator(".text-4xl").innerText()).replace(/\D/g, ""));

    // A delivery whose answer is lost: the server records it, the page never
    // hears. Pressing Record again must send the same id, so it counts once.
    let lost = 0;
    await page.route(MOVEMENTS, async (route) => {
      const request = route.request();
      const headers = await request.allHeaders();
      const response = await fetch(`http://${LOCAL_HOST}:${port}${new URL(request.url()).pathname}`, {
        method: "POST",
        headers: { cookie: headers.cookie ?? "", origin: headers.origin ?? "", "content-type": "application/json" },
        body: request.postData(),
      });
      if (response.status === 201) lost++;
      await route.abort();
    });
    await sheet.getByLabel("Quantity received").fill("24");
    await sheet.getByRole("button", { name: "Record" }).click();
    const told = await sheet.getByRole("alert").filter({ hasText: "Couldn't reach Trail" }).waitFor({ timeout: 5000 }).then(() => true, () => false);
    await page.unroute(MOVEMENTS);
    check("stockroom lan: a delivery is sent, and a lost answer is reported", lost === 1 && told && sent.length === 1, `recorded by the server: ${lost}; told: ${told}; sent: ${sent.length}`);
    await sheet.getByRole("button", { name: "Record" }).click();
    const received = await sheet.getByRole("alert").filter({ hasText: `Already recorded: Received 24 × ${name}` }).waitFor({ timeout: 5000 }).then(() => true, () => false);
    check("stockroom lan: the retry carries the same request id and the delivery counts once", received && sent.length === 2 && sent[0] === sent[1] && (await levelIs(before + 24)), `said so: ${received}; ids: ${sent.join(", ")}; level: ${await sheet.locator(".text-4xl").innerText()}`);

    await sheet.getByText("Shipped", { exact: true }).click();
    await sheet.getByLabel("Quantity shipped").fill("1");
    await sheet.getByRole("button", { name: "Record" }).click();
    check("stockroom lan: a shipment is recorded", (await toast(`Shipped 1 × ${name}`)) && (await levelIs(before + 23)), await sheet.locator(".text-4xl").innerText());

    await sheet.getByText("Counted", { exact: true }).click();
    await sheet.getByLabel("Counted level").fill("3");
    await sheet.getByRole("button", { name: "Record" }).click();
    check("stockroom lan: a stocktake is recorded", (await toast(`Counted 3 × ${name}`)) && (await levelIs(3)), await sheet.locator(".text-4xl").innerText());

    const fresh = new Set(sent);
    check("stockroom lan: each movement has its own version-4 UUID", sent.length === 4 && fresh.size === 3 && sent.every((id) => UUID_V4.test(id ?? "")), sent.join(", "));
    // The lost answer is logged by the browser as a failed load; anything else is an error.
    const unexpected = errors.filter((e) => !/net::ERR_FAILED/.test(e));
    check("stockroom lan: no console errors", unexpected.length === 0, unexpected.join(" | "));
  } finally {
    await browser.close();
    server.kill();
  }
}
