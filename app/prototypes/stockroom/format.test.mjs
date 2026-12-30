// Unit tests for money, dates and quantities as text. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { formatDay, formatDayTime, formatMoney, formatQuantity, moneyInput, parseMoney } from "./format.mjs";

// How amounts are read and written is lib/region.test.mjs's; this is Stockroom's use of it.
test("money is dinars, in whole fils", () => {
  assert.equal(formatMoney(1_547_490), "KWD\u00a01,547.490");
  assert.equal(formatMoney(150, { code: false }), "0.150");
  assert.equal(moneyInput(2750), "2.750");
  assert.deepEqual(["2.75", "1,200", "0,500", "£2.35"].map(parseMoney), [2750, 1_200_000, null, null]);
});

describe("dates and quantities", () => {
  test("day first, in Kuwait", () => {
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
