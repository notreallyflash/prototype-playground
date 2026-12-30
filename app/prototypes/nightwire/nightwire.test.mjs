// Unit tests for Nightwire's logic, in plain Node. npm run test:units
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, test } from "node:test";
import { addDays, daysBetween, dueLabel, isDay, longDay } from "../../../components/nightwire/dates.mjs";
import { sanitizeGuide } from "./guide.mjs";
import { dayInSentence, groupTasks, matches, newTaskId, rescheduleDays, sanitizeTasks, splitByDay, untouchedSamples, upsert, weekLoad } from "./tasks.mjs";

const TODAY = "2026-12-24"; // a Thursday
const task = (over) => ({ id: "a", title: "A", notes: "", project: null, priority: "medium", due: null, status: "todo", createdAt: "", ...over });
const ids = (tasks) => tasks.map((t) => t.id);

describe("dates", () => {
  test("cross months, years and leap days", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addDays("2028-02-28", 1), "2028-02-29");
    assert.equal(daysBetween("2026-12-24", "2027-01-01"), 8);
  });
  test("dayKey is Kuwait's day, whatever the device is set to", () => {
    const moments = {
      "2026-12-30T20:59:59Z": "2026-12-30",
      "2026-12-30T21:00:00Z": "2026-12-31",
      "2026-12-31T20:59:59Z": "2026-12-31",
      "2026-12-31T21:00:00Z": "2027-01-01",
      // Summer time in London and New York.
      "2027-06-30T20:59:59Z": "2027-06-30",
      "2027-06-30T21:00:00Z": "2027-07-01",
    };
    const script = `import { dayKey } from ${JSON.stringify(new URL("../../../components/nightwire/dates.mjs", import.meta.url).href)};
      console.log(JSON.stringify([new Date(2027, 0, 1).getTimezoneOffset(), ...${JSON.stringify(Object.keys(moments))}.map((at) => dayKey(new Date(at)))]));`;
    for (const [TZ, offset] of Object.entries({ UTC: 0, "Asia/Kuwait": -180, "Europe/London": 0, "America/New_York": 300, "Asia/Dubai": -240, "Asia/Tokyo": -540 })) {
      const { stdout, stderr } = spawnSync(process.execPath, ["--input-type=module", "-e", script], { env: { ...process.env, TZ }, encoding: "utf8" });
      // The offset proves the zone was really set.
      assert.equal(stdout.trim(), JSON.stringify([offset, ...Object.values(moments)]), `${TZ} ${stderr}`);
    }
  });
  test("isDay refuses days that don't exist", () => {
    assert.ok(isDay("2028-02-29"));
    for (const bad of ["2026-02-30", "2026-13-01", "24-12-2026", "", null, 5]) assert.equal(isDay(bad), false);
  });
  test("labels", () => {
    assert.equal(dueLabel(TODAY, TODAY), "Today");
    assert.equal(dueLabel("2026-12-25", TODAY), "Tomorrow");
    assert.equal(dueLabel("2026-12-23", TODAY), "1 day overdue");
    assert.equal(dueLabel("2026-12-22", TODAY), "2 days overdue");
    assert.equal(dueLabel("2026-12-27", TODAY), "Sun 27 Dec");
    assert.equal(dueLabel("2027-08-23", TODAY), "Mon 23 Aug");
    assert.equal(dueLabel("2028-12-22", TODAY), "Fri 22 Dec 2028");
    assert.equal(longDay("2026-12-25"), "Friday 25 December");
  });
});

describe("tasks", () => {
  const list = [
    task({ id: "undated" }),
    task({ id: "low", due: TODAY, priority: "low" }),
    task({ id: "high", due: TODAY, priority: "high", project: "infra" }),
    task({ id: "late", due: "2026-12-20" }),
    task({ id: "late-done", due: "2026-12-20", status: "done" }),
    task({ id: "doing", due: "2026-12-26", status: "doing" }),
    task({ id: "far", due: "2026-12-31" }),
  ];
  const grouped = (filter) => groupTasks(list.filter((t) => matches(t, filter, TODAY)), TODAY);
  test("overdue first, then by day and priority, undated last", () => {
    const groups = groupTasks([...list, task({ id: "late-doing", due: "2026-12-19", status: "doing" })], TODAY);
    assert.deepEqual(ids(groups.overdue), ["late-doing", "late"]);
    assert.deepEqual(ids(groups.todo), ["high", "low", "far", "undated"]);
    assert.deepEqual(ids(groups.doing), ["doing"]);
    assert.deepEqual(ids(groups.done), ["late-done"]);
  });
  test("a past day in a sentence is its date", () => {
    assert.deepEqual([TODAY, "2026-12-25", "2026-12-20", "2025-12-20"].map((day) => dayInSentence(day, TODAY)), ["today", "tomorrow", "Sun 20 Dec", "Sat 20 Dec 2025"]);
  });
  test("open tasks are split into today, later and undated, in the same order", () => {
    const split = splitByDay(grouped({ day: null, project: null }).todo, TODAY);
    assert.deepEqual([ids(split.today), ids(split.upcoming), ids(split.undated)], [["high", "low"], ["far"], ["undated"]]);
  });
  test("today's filter includes overdue open tasks; filters combine", () => {
    const today = grouped({ day: TODAY, project: null });
    assert.deepEqual([ids(today.overdue), ids(today.todo), ids(today.done)], [["late"], ["high", "low"], []]);
    assert.deepEqual(ids(grouped({ day: TODAY, project: "infra" }).todo), ["high"]);
  });
  test("reschedule days; on a Saturday, tomorrow already is next week", () => {
    assert.deepEqual(rescheduleDays(TODAY).map((d) => d.day), [TODAY, "2026-12-25", "2026-12-27"]);
    assert.deepEqual(rescheduleDays("2026-12-26").map((d) => d.day), ["2026-12-26", "2026-12-27"]);
    assert.equal(rescheduleDays("2026-12-27")[2].day, "2027-01-03", "on a Sunday, a week ahead");
    assert.deepEqual(rescheduleDays(TODAY, "2026-12-25").map((d) => d.day), [TODAY, "2026-12-27"], "not its own day");
  });
  test("a stored guide is cleaned up", () => {
    assert.deepEqual(sanitizeGuide(null), { tried: [], closed: false });
    assert.deepEqual(sanitizeGuide({ tried: ["move", "x", "add"], closed: 1 }), { tried: ["add", "move"], closed: false });
  });
  test("only samples still in their own words are cleared", () => {
    const samples = ["1", "2", "3", "4"].map((n) => task({ id: `sample-${n}`, title: n }));
    const now = [{ ...samples[0], status: "done", due: TODAY }, { ...samples[1], title: "Mine" }, { ...samples[2], notes: "Mine" }, { ...samples[3], project: "mine" }, task({ id: "own", title: "1" })];
    assert.deepEqual(ids(untouchedSamples(now, samples)), ["sample-1"]);
  });
  test("the week has seven days and leaves out done and later tasks", () => {
    const week = weekLoad(list, TODAY);
    assert.deepEqual(week.map((d) => d.tasks.length), [3, 0, 1, 0, 0, 0, 0]);
    assert.equal(week[6].day, "2026-12-30");
  });
  test("upsert replaces by id and puts deleted tasks back", () => {
    const without = list.filter((t) => t.id !== "low");
    assert.deepEqual(new Set(ids(upsert(without, [list[1]]))), new Set(ids(list)));
    assert.equal(upsert(list, [task({ id: "low", title: "B" })]).length, list.length);
  });
  test("sanitizeTasks repairs what it can and drops the rest", () => {
    assert.equal(sanitizeTasks({}), null);
    assert.deepEqual(sanitizeTasks([]), []);
    const stored = [null, 4, { id: "x" }, { id: "BAD ID", title: "x" }, { id: "ok", title: " T ", due: "2026-02-30", status: "?", priority: 9 }, { id: "ok", title: "T2" }];
    assert.deepEqual(sanitizeTasks(stored), [task({ id: "ok", title: "T2" })]);
  });
  test("a saved due date stays the day it was", () => {
    for (const due of ["2026-12-31", "2027-01-01", "2028-02-29"]) assert.equal(sanitizeTasks([task({ due })])[0].due, due);
  });
  test("ids are valid for storage and don't repeat", () => {
    const made = Array.from({ length: 2000 }, () => newTaskId());
    assert.equal(new Set(made).size, 2000);
    assert.match(made[0], /^[a-f0-9]{16}$/);
  });
});
