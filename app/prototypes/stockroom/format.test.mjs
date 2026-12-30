// Unit tests for GBP and en-GB formatting. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { formatDay, formatDayTime, formatMoney, formatQuantity, parsePounds, penceToInput } from "./format.mjs";

describe("money is GBP, in pence", () => {
  test("formats pence as pounds", () => {
    assert.equal(formatMoney(235), "£2.35");
    assert.equal(formatMoney(0), "£0.00");
    assert.equal(formatMoney(5), "£0.05");
    assert.equal(formatMoney(1_248_000, { whole: true }), "£12,480");
    assert.equal(formatMoney(1_248_049, { whole: true }), "£12,480");
    assert.equal(formatMoney(10_000_000), "£100,000.00");
    assert.equal(formatMoney(987_654_321_00, { whole: true }), "£987,654,321");
  });

  test("reads pounds and pence as typed, and refuses anything else", () => {
    for (const [text, pence] of [["2.35", 235], ["2.3", 230], ["2", 200], ["£2.35", 235], [" 0.05 ", 5], ["1,200", 120_000], ["£1,200.50", 120_050], ["0", 0]]) {
      assert.equal(parsePounds(text), pence, text);
    }
    for (const text of ["2.355", "-2", "", "two", "2.", ".5", "1,20", "$2", "2e3", "€2", "1.2.3"]) {
      assert.equal(parsePounds(text), null, text);
    }
    assert.equal(penceToInput(235), "2.35");
    assert.equal(penceToInput(200), "2.00");
  });
});

describe("dates and quantities", () => {
  test("en-GB, in Kuwait (UTC+3)", () => {
    assert.equal(formatDay("2026-12-21T14:05:00.000Z"), "21 Dec");
    assert.equal(formatDayTime("2026-12-21T14:05:00.000Z"), "21 Dec, 17:05");
  });

  test("the date changes at midnight in Kuwait, not in UTC", () => {
    assert.equal(formatDayTime("2026-12-21T20:59:00.000Z"), "21 Dec, 23:59");
    assert.equal(formatDayTime("2026-12-21T21:00:00.000Z"), "22 Dec, 00:00");
    assert.equal(formatDay("2026-12-21T21:00:00.000Z"), "22 Dec");
    assert.equal(formatDayTime("2026-12-31T21:00:00.000Z"), "1 Jan, 00:00");
  });

  test("quantities read with their unit", () => {
    assert.equal(formatQuantity(41, "box"), "41 boxes");
    assert.equal(formatQuantity(1, "box"), "1 box");
    assert.equal(formatQuantity(1240, "each"), "1,240");
    assert.equal(formatQuantity(1, "litre"), "1 litre");
    assert.equal(formatQuantity(3, "kg"), "3 kg");
  });
});
