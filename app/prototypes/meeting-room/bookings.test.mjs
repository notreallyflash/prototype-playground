import assert from "node:assert/strict";
import { test } from "node:test";
import { availability, findMine, freeStarts, myBookings, nextFree, openWindow, refusal, sanitize, UNCHANGED, withBooking, withCancelled } from "./bookings.mjs";
import { WEEK } from "./data.mjs";
import { bookableRanges, defaultEnd, endOptions } from "./ranges.mjs";
import { formatTime, officeDay } from "./time.mjs";

const THURSDAY = "2026-12-31";
const t = (day, time) => Date.parse(`${day}T${time}:00+03:00`);
const NOW = t(THURSDAY, "10:10");
const ask = (start, end, more = {}) => ({
  room_id: "meeting-room",
  title: "Demo",
  description: null,
  start_at: new Date(t(THURSDAY, start)).toISOString(),
  end_at: new Date(t(THURSDAY, end)).toISOString(),
  attendee_count: null,
  ...more,
});
const book = (state, request, id = "a") => withBooking(state, request, id).state;

test("the demo week has no clashes, and keeps to office hours and room sizes", () => {
  for (const [weekday, bookings] of Object.entries(WEEK)) {
    const day = `2027-01-0${3 + Number(weekday)}`; // Sunday 3 January
    const before = t(day, "00:00");
    const placed = [];
    for (const [room_id, start, end, title, who] of bookings) {
      const request = { room_id, title, description: null, start_at: new Date(t(day, start)).toISOString(), end_at: new Date(t(day, end)).toISOString(), attendee_count: who.attendees ?? null };
      const problem = refusal(request, UNCHANGED, before);
      // Its own seeded copy is the only thing in its way.
      assert.match(problem ?? "just been booked", /just been booked/, title);
      const clash = placed.some((other) => other.room_id === room_id && other.start < end && start < other.end);
      assert.equal(clash, false, title);
      placed.push({ room_id, start, end });
    }
  }
});

test("a day is its free and booked time, in order, with nothing private", () => {
  const day = availability("meeting-room", THURSDAY, UNCHANGED);
  assert.deepEqual(
    day.intervals.map((i) => `${formatTime(i.start_at)}-${formatTime(i.end_at)} ${i.status}`),
    ["08:00-11:00 free", "11:00-12:30 booked", "12:30-15:00 free", "15:00-16:00 booked", "16:00-18:00 free"],
  );
  assert.deepEqual(day.bookings.map((b) => b.is_mine), [false, true]);
  assert.ok(day.bookings.every((b) => !("description" in b) && !("attendee_count" in b)));
});

test("the office is closed on Friday and Saturday", () => {
  assert.equal(openWindow("2027-01-01"), null);
  assert.equal(openWindow("2027-01-02"), null);
  assert.deepEqual(freeStarts("meeting-room", "2027-01-01", UNCHANGED, NOW), []);
});

test("only free times still to come are offered, and an end never crosses a booking", () => {
  const starts = freeStarts("meeting-room", THURSDAY, UNCHANGED, NOW).map((at) => formatTime(at));
  assert.deepEqual(starts.slice(0, 3), ["10:30", "12:30", "13:00"]);
  const ranges = bookableRanges(availability("meeting-room", THURSDAY, UNCHANGED), NOW);
  assert.deepEqual(endOptions(ranges, t(THURSDAY, "10:30"), 30).map((at) => formatTime(at)), ["11:00"]);
  const ends = endOptions(ranges, t(THURSDAY, "13:00"), 30);
  assert.equal(formatTime(defaultEnd(ends, t(THURSDAY, "13:00"))), "14:00");
  assert.equal(formatTime(ends.at(-1)), "15:00");
});

test("a booking is taken, then refused to anyone else, then free again once cancelled", () => {
  const request = ask("13:00", "14:00", { attendee_count: 4, description: "Notes" });
  assert.equal(refusal(request, UNCHANGED, NOW), null);
  const booked = book(UNCHANGED, request);
  assert.match(refusal(ask("13:30", "14:30"), booked, NOW), /just been booked/);
  assert.equal(refusal(ask("14:00", "15:00"), booked, NOW), null);
  assert.equal(findMine(booked, "a").description, "Notes");
  assert.ok(myBookings("upcoming", booked, NOW).some((b) => b.id === "a"));
  const cancelled = withCancelled(booked, "a", NOW);
  assert.equal(refusal(ask("13:30", "14:30"), cancelled, NOW), null);
  assert.equal(myBookings("past", cancelled, NOW).find((b) => b.id === "a").status, "cancelled");
});

test("each rule refuses in words", () => {
  const cases = [
    [ask("09:00", "10:00"), /past/],
    [ask("13:10", "14:00"), /30-minute/],
    [ask("14:00", "13:00"), /after the start/],
    [ask("17:00", "18:30"), /office hours/],
    [ask("13:00", "14:00", { attendee_count: 11 }), /at most 10 people/],
    [ask("13:00", "14:00", { attendee_count: 1.5 }), /whole number/],
    [ask("13:00", "14:00", { title: "  " }), /title/],
    [ask("13:00", "14:00", { room_id: "attic" }), /not available/],
    [ask("11:30", "12:00"), /just been booked/],
  ];
  for (const [request, expected] of cases) assert.match(refusal(request, UNCHANGED, NOW), expected);
});

test("a colleague's booking and one that has ended can't be cancelled", () => {
  const [theirs, mine] = availability("meeting-room", THURSDAY, UNCHANGED).bookings;
  assert.equal(withCancelled(UNCHANGED, theirs.id, NOW), UNCHANGED);
  assert.equal(withCancelled(UNCHANGED, mine.id, t(THURSDAY, "16:00")), UNCHANGED);
  assert.deepEqual(withCancelled(UNCHANGED, mine.id, NOW).cancelled, [mine.id]);
});

test("My Bookings: soonest first ahead, latest first behind", () => {
  const ahead = myBookings("upcoming", UNCHANGED, NOW).map((b) => b.start_at);
  assert.deepEqual(ahead, [...ahead].sort());
  assert.equal(officeDay(ahead[0]), THURSDAY);
  const behind = myBookings("past", UNCHANGED, NOW);
  assert.ok(behind.every((b) => Date.parse(b.start_at) < NOW));
  assert.deepEqual(behind.map((b) => b.start_at), behind.map((b) => b.start_at).sort().reverse());
  assert.ok(behind.some((b) => b.status === "cancelled"));
});

test("after hours and at the weekend, the next free time is on the next working day", () => {
  assert.deepEqual(nextFree(THURSDAY, "workspace", UNCHANGED, NOW), { day: THURSDAY, roomId: "workspace" });
  assert.deepEqual(nextFree(THURSDAY, "workspace", UNCHANGED, t(THURSDAY, "19:00")), { day: "2027-01-03", roomId: "workspace" });
  assert.deepEqual(nextFree("2027-01-01", "workspace", UNCHANGED, t("2027-01-01", "11:00")), { day: "2027-01-03", roomId: "workspace" });
});

test("stored changes survive a reload, and damaged ones are dropped", () => {
  let state = book(UNCHANGED, ask("13:00", "14:00"));
  state = withCancelled(state, "a", NOW);
  state = book(state, ask("13:00", "14:30"), "b");
  assert.deepEqual(sanitize(JSON.parse(JSON.stringify(state))), state);
  for (const bad of [null, 3, "x", [], { added: 1, cancelled: {} }, { added: [null, {}, { id: "x", title: "x", start_at: "x", end_at: "x" }], cancelled: [4] }]) {
    assert.deepEqual(sanitize(bad), UNCHANGED);
  }
  const clash = { added: [...state.added, { ...state.added[1], id: "c" }], cancelled: state.cancelled };
  assert.deepEqual(sanitize(clash), state);
});
