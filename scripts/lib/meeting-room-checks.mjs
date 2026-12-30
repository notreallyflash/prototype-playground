// Meeting Room's checks for check:ui: book a room, see it confirmed and on
// the schedule, find it again after a reload, cancel it, reset. The clock is
// fixed, so they pass at night and at the weekend too.
import { installHelpers } from "./identity-checks.mjs";

const STORED = "trail:meeting-room:bookings";
const THURSDAY_MORNING = new Date("2026-12-31T10:10:00+03:00");
const LAYOUTS = [
  ["mobile", { width: 375, height: 740 }],
  ["desktop", { width: 1280, height: 800 }],
];

export async function meetingRoomChecks(browser, url, { check, withPage }) {
  const open = (options, at, fn) =>
    withPage(browser, { reducedMotion: "reduce", ...options }, async (page, errors) => {
      page.setDefaultTimeout(10_000);
      await page.clock.setFixedTime(at);
      await page.goto(`${url}/prototypes/meeting-room`);
      await page.getByRole("button", { name: /^Book (a|this) room$/ }).waitFor();
      await fn(page, errors);
    });
  const button = (page, name) => page.getByRole("button", { name });
  const focused = (page) => page.evaluate(() => document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || "");

  await Promise.all([
    ...LAYOUTS.map(([label, viewport]) =>
      open({ viewport, hasTouch: label === "mobile" }, THURSDAY_MORNING, async (page, errors) => {
        const name = `meeting-room ${label}`;
        check(`${name}: a time that is taken or has passed can't be booked`, (await button(page, /^Book Meeting Room from (09:00|10:00|11:30)/).count()) === 0);

        await button(page, /^Book Meeting Room from 13:00/).click();
        const form = page.getByRole("dialog");
        await form.getByRole("button", { name: "Book room" }).click();
        check(`${name}: a booking needs a title`, (await form.getByText("Enter a title for the booking.").count()) === 1);
        await form.getByLabel("Title").fill("Check booking");
        await form.getByLabel("Attendees").fill("11");
        await form.getByRole("button", { name: "Book room" }).click();
        check(`${name}: a room's size is respected`, (await form.getByText("Meeting Room holds at most 10 people.").count()) === 1);
        await form.getByLabel("Attendees").fill("6");
        const ends = await form.getByLabel("End", { exact: true }).locator("option").allInnerTexts();
        check(`${name}: an end never runs into the next booking`, ends.at(-1) === "15:00 (2 h)", ends.join());
        await form.getByRole("button", { name: "Book room" }).click();
        await page.getByRole("heading", { name: "Room booked" }).waitFor();
        const summary = await page.getByRole("dialog").innerText();
        check(`${name}: the confirmation says what was booked`, ["Check booking", "Meeting Room", "Thursday 31 December 2026", "13:00 – 14:00", "6 people"].every((text) => summary.includes(text)), summary);
        await button(page, "Done").click();
        const block = button(page, /^Check booking, 13:00 to 14:00, your booking/);
        await block.waitFor();
        await page.waitForFunction(() => document.activeElement?.hasAttribute("data-booking")).catch(() => {});
        check(`${name}: Done goes to the booking on the schedule`, (await focused(page)).startsWith("Check booking"), await focused(page));
        check(`${name}: its time is no longer offered`, (await button(page, /^Book Meeting Room from 13:[03]0/).count()) === 0);

        await page.reload();
        await block.waitFor();
        await button(page, "My Bookings").click();
        await button(page, /Check booking/).click();
        await button(page, "Cancel booking").click();
        await button(page, "Yes, cancel booking").click();
        await page.getByText(/^Cancelled: Check booking/).waitFor();
        check(`${name}: a cancelled booking leaves Upcoming`, (await button(page, /Check booking/).count()) === 0);
        await button(page, "Past & cancelled").click();
        check(`${name}: and is kept under Past & cancelled`, /Cancelled/.test(await button(page, /Check booking/).innerText()));
        await button(page, "Room Schedule").click();
        check(`${name}: its time can be booked again`, (await button(page, /^Book Meeting Room from 13:00/).count()) === 1);

        await button(page, "Reset demo").click();
        await page.getByRole("dialog").getByRole("button", { name: "Reset demo" }).click();
        check(`${name}: Reset demo clears what was stored`, (await page.evaluate((key) => localStorage.getItem(key), STORED)) === null);
        check(`${name}: nothing runs off the side, and no console errors`, errors.length === 0 && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)), errors.join(" | "));
      }),
    ),
    // Without pointing at anything: touch has no hover. A tablet has the calendar too, and Week view its narrowest columns.
    ...[...LAYOUTS, ["tablet", { width: 768, height: 1024 }]].flatMap(([label, viewport]) =>
      ["light", "dark"].map((colorScheme) =>
        open({ viewport, hasTouch: label !== "desktop", colorScheme }, THURSDAY_MORNING, async (page) => {
          await page.evaluate((theme) => localStorage.setItem("theme", theme), colorScheme);
          await page.reload();
          await page.evaluate(installHelpers);
          for (const view of label === "mobile" ? ["Day"] : ["Day", "Week"]) {
            if (view === "Week") await page.getByRole("button", { name: "Week", exact: true }).click();
            const free = button(page, /^Book .+ from \d\d:\d\d/);
            await free.first().waitFor();
            const unclear = await free.evaluateAll((list) =>
              list.filter((el) => !el.innerText.includes(/\d\d:\d\d/.exec(el.ariaLabel)[0]) || el.scrollWidth > el.clientWidth || !(window.__fn.textContrast(el) >= 4.5)).map((el) => el.ariaLabel),
            );
            check(`meeting-room ${label} ${colorScheme}: ${view} view shows every free time at rest`, unclear.length === 0, unclear.join());
          }
        }),
      ),
    ),
    open({ viewport: LAYOUTS[1][1] }, new Date("2027-01-01T11:00:00+03:00"), async (page) => {
      check("meeting-room: on a closed day it says so and offers the next one", (await page.getByText("The office is closed on this day.").count()) === 1 && (await button(page, "Go to Sun 3 January").count()) === 1);
      await button(page, "Book a room").click();
      check("meeting-room: and booking starts on the next open day", (await page.getByLabel("Date", { exact: true }).inputValue()) === "2027-01-03");
    }),
    open({ viewport: LAYOUTS[1][1] }, THURSDAY_MORNING, async (page) => {
      await button(page, /^Book Meeting Room from 10:30/).focus();
      await page.keyboard.press("ArrowDown");
      const down = await focused(page);
      await page.keyboard.press("ArrowLeft");
      check("meeting-room: the arrow keys move between free times and rooms", down.startsWith("Book Meeting Room from 12:30") && (await focused(page)).startsWith("Book Focus Room from 12:30"), `${down} / ${await focused(page)}`);
    }),
  ]);
}
