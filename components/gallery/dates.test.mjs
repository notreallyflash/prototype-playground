// The gallery's dates. npm run test:units
import assert from "node:assert/strict";
import { test } from "node:test";
import { fullDate, relativeDate } from "./dates.mjs";

test("days change at midnight in Kuwait, not in UTC", () => {
  const updated = "2026-12-30T20:30:00Z"; // 23:30 on the 30th in Kuwait
  assert.equal(relativeDate(updated, Date.parse("2026-12-30T20:59:59Z")), "today");
  assert.equal(relativeDate(updated, Date.parse("2026-12-30T21:00:00Z")), "yesterday", "still the 30th in UTC");
  assert.equal(relativeDate("2026-12-30T21:30:00Z", Date.parse("2026-12-31T09:00:00Z")), "today", "updated at 00:30 in Kuwait");
});

test("counts days and weeks, then gives the date, day first", () => {
  const now = Date.parse("2026-12-31T09:00:00Z");
  const ago = (/** @type {number} */ days) => relativeDate(new Date(now - days * 86_400_000).toISOString(), now);
  assert.deepEqual([0, 1, 2, 6, 7, 13, 14, 34, 35].map(ago), ["today", "yesterday", "2 days ago", "6 days ago", "1 week ago", "1 week ago", "2 weeks ago", "4 weeks ago", "26 Nov 2026"]);
  assert.equal(relativeDate(new Date(now + 60_000).toISOString(), now), "today", "a clock a little behind");
  assert.equal(fullDate("2026-12-31T21:00:00Z"), "1 Jan 2027");
  assert.deepEqual([fullDate("soon"), relativeDate("soon", now)], ["", ""]);
});
