import assert from "node:assert/strict";
import { test } from "node:test";
import { openWindow } from "./bookings.mjs";
import { formatDay, formatDayShort, formatMonth, formatTime, formatTimeRange, officeDay, officeMidnight, toApiInstant } from "./time.mjs";

test("the office keeps Kuwait time", () => {
  assert.equal(officeMidnight("2026-12-31"), Date.parse("2026-12-30T21:00:00Z"));
  assert.deepEqual(["2026-12-30T20:59:59Z", "2026-12-30T21:00:00Z"].map(officeDay), ["2026-12-30", "2026-12-31"]);
  const hours = openWindow("2026-12-31");
  assert.deepEqual([toApiInstant(hours.start), toApiInstant(hours.end)], ["2026-12-31T05:00:00.000Z", "2026-12-31T15:00:00.000Z"]);
  assert.equal(formatTime("2026-12-31T11:00:00Z"), "14:00");
  assert.equal(formatTimeRange("2026-12-31T14:00:00Z", "2026-12-31T21:00:00Z"), "17:00 – midnight");
});

test("days read day first, without a comma", () => {
  assert.deepEqual([formatDay, formatDayShort, formatMonth].map((as) => as("2026-12-06")), ["Sunday 6 December 2026", "Sun 6 Dec 2026", "Dec"]);
});
