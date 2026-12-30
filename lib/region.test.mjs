// Unit tests for Trail's region. npm run test:units
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, test } from "node:test";
import { createRegion, KUWAIT, region } from "./region.mjs";

const HOUR = 3_600_000;
const NEW_YORK = createRegion({ locale: "en-US", dateLocale: "en-US", timeZone: "America/New_York", currency: "USD", currencyDigits: 2 });
/** Two years of days, both daylight-saving changes included. */
const DAYS = Array.from({ length: 730 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));

/** An instant and the day it is in Kuwait. */
const MOMENTS = [
  ["2026-12-30T20:59:59Z", "2026-12-30"],
  ["2026-12-30T21:00:00Z", "2026-12-31"],
  ["2026-12-31T20:59:59Z", "2026-12-31"],
  ["2026-12-31T21:00:00Z", "2027-01-01"],
  ["2027-07-01T21:00:00Z", "2027-07-02"],
];

describe("days", () => {
  test("an instant's day changes at midnight in Kuwait", () => {
    for (const [instant, day] of MOMENTS) assert.equal(region.dayOf(instant), day, instant);
    assert.equal(region.dayOf(Date.parse(MOMENTS[1][0])), "2026-12-31", "epoch milliseconds");
    assert.equal(region.dayOf(new Date(MOMENTS[1][0])), "2026-12-31", "a Date");
  });

  test("whatever time zone the device is set to", () => {
    const script = `import { region } from ${JSON.stringify(new URL("./region.mjs", import.meta.url).href)};
      console.log(JSON.stringify([${JSON.stringify(MOMENTS)}.map(([at]) => region.dayOf(at)), region.startOfDay("2026-12-31"), region.formatTime("2026-12-31T11:00:00Z")]));`;
    const expected = JSON.stringify([MOMENTS.map(([, day]) => day), Date.parse("2026-12-30T21:00:00Z"), "14:00"]);
    for (const TZ of ["UTC", "Europe/London", "America/New_York", "America/Los_Angeles", "Asia/Dubai", "Asia/Tokyo", "Pacific/Auckland"]) {
      const { stdout, stderr } = spawnSync(process.execPath, ["--input-type=module", "-e", script], { env: { ...process.env, TZ }, encoding: "utf8" });
      assert.equal(stdout.trim(), expected, `${TZ} ${stderr}`);
    }
  });

  test("a day starts at its own midnight, daylight saving or not", () => {
    assert.equal(region.startOfDay("2026-12-31"), Date.parse("2026-12-30T21:00:00Z"));
    for (const [name, place] of [["Kuwait", region], ["New York", NEW_YORK]]) {
      for (const day of DAYS) {
        const start = place.startOfDay(day);
        assert.equal(place.dayOf(start), day, `${name} ${day}`);
        assert.notEqual(place.dayOf(start - 1), day, `${name} ${day}`);
      }
    }
  });

  test("the time left until midnight", () => {
    assert.equal(region.msUntilNextDay("2026-12-31T20:59:59Z"), 1000);
    assert.equal(region.msUntilNextDay("2026-12-31T21:00:00Z"), 24 * HOUR, "at midnight, a whole day");
    assert.equal(region.msUntilNextDay("2026-12-31T20:59:59.750Z"), 250);
    assert.equal(NEW_YORK.msUntilNextDay(NEW_YORK.startOfDay("2027-03-14")), 23 * HOUR, "clocks go forward");
    assert.equal(NEW_YORK.msUntilNextDay(NEW_YORK.startOfDay("2027-11-07")), 25 * HOUR, "clocks go back");
  });
});

describe("dates and times as text", () => {
  const FULL = /** @type {const} */ ({ day: "numeric", month: "short", year: "numeric" });

  test("the day first, and a 24-hour clock", () => {
    assert.equal(region.formatInstant("2026-12-30T21:30:00Z", FULL), "31 Dec 2026");
    assert.equal(region.formatInstant("2026-12-30T21:30:00Z", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }), "31 Dec, 00:30");
    assert.equal(region.formatTime("2026-12-31T11:00:00Z"), "14:00");
    assert.equal(region.formatTime("2026-12-31T21:00:00Z"), "00:00", "midnight isn't 24:00");
  });

  test("a calendar day never moves", () => {
    assert.equal(region.formatDay("2026-12-31", FULL), "31 Dec 2026");
    assert.equal(NEW_YORK.formatDay("2026-12-31", FULL), "Dec 31, 2026");
  });

  test("dates have a locale the runtime really has", () => {
    // Kuwait's own, en-KW, is accepted and then becomes US English.
    assert.equal(new Intl.DateTimeFormat(KUWAIT.dateLocale).resolvedOptions().locale, "en-GB");
  });
});

describe("numbers and money", () => {
  test("dinars have three decimals, always", () => {
    const { minimumFractionDigits, maximumFractionDigits } = new Intl.NumberFormat("en-KW", { style: "currency", currency: "KWD" }).resolvedOptions();
    assert.deepEqual([minimumFractionDigits, maximumFractionDigits], [KUWAIT.currencyDigits, KUWAIT.currencyDigits], "as Intl has it");
    for (const [fils, text] of [[0, "0.000"], [5, "0.005"], [1250, "1.250"], [35_500, "35.500"], [1_547_490, "1,547.490"]]) {
      assert.equal(region.formatMoney(fils), `KWD\u00a0${text}`);
      assert.equal(region.formatMoney(fils, { code: false }), text);
    }
    assert.equal(region.moneyInput(1_200_500), "1200.500");
    assert.equal(region.formatNumber(1240), "1,240");
  });

  test("another currency brings its own decimals", () => {
    assert.equal(NEW_YORK.formatMoney(123_450), "USD\u00a01,234.50");
    assert.equal(NEW_YORK.parseMoney("2.5"), 250);
    const yen = createRegion({ ...KUWAIT, currency: "JPY", currencyDigits: 0 });
    assert.deepEqual([yen.formatMoney(1200), yen.parseMoney("1,200"), yen.parseMoney("1.5")], ["JPY\u00a01,200", 1200, null]);
  });

  test("reads amounts as typed, and refuses what isn't clear", () => {
    for (const [text, fils] of [["1.250", 1250], ["KWD 1.250", 1250], ["kwd1.25", 1250], ["KWD\u00a01.250", 1250], [" 2.5 ", 2500], ["3", 3000], ["0", 0], ["1,200", 1_200_000], ["1,200.500", 1_200_500]]) {
      assert.equal(region.parseMoney(text), fils, text);
    }
    for (const text of ["", " ", "KWD", "0,500", "1,20", "1,2000", ",200", "1.2345", "1.", ".5", "-1", "+1", "£2.35", "1e3", "1.000,5", "1.2.3", "99999999999999"]) {
      assert.equal(region.parseMoney(text), null, text);
    }
  });

  test("takes out thousands separators only where they belong", () => {
    for (const [text, plain] of [["1200", "1200"], ["1,200", "1200"], ["+1,200", "+1200"], ["1,234,567.5", "1234567.5"], ["250.5", "250.5"]]) assert.equal(region.ungroup(text), plain, text);
    for (const text of ["1,20", "1,", ",200", "0,500", "1,,200", "1,2000", "12,00", "1.5,000"]) assert.equal(region.ungroup(text), null, text);
  });

  test("what is shown can be typed back", () => {
    for (const fils of [0, 5, 1250, 999_999, 10_000_000]) {
      assert.equal(region.parseMoney(region.formatMoney(fils)), fils);
      assert.equal(region.parseMoney(region.moneyInput(fils)), fils);
    }
  });
});

test("names sort without regard to case, and numbers by size", () => {
  assert.deepEqual(["Box 10", "box 9", "Café", "cab"].sort(region.compare), ["box 9", "Box 10", "cab", "Café"]);
});
