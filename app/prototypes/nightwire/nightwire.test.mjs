// Unit tests for Nightwire's logic, in plain Node. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { addDays, dayKey, daysBetween, dueLabel, isDay, longDay } from "../../../components/nightwire/dates.mjs";
import { normalizeProject, parseDraft } from "./parse.mjs";
import { groupTasks, newTaskId, sanitizeTasks, upsert, weekLoad } from "./tasks.mjs";

const TODAY = "2026-12-24"; // a Thursday
const task = (over) => ({ id: "a", title: "A", notes: "", project: null, priority: "medium", due: null, status: "todo", createdAt: "", ...over });
const ids = (tasks) => tasks.map((t) => t.id);

describe("dates", () => {
  test("cross months, years and leap days", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addDays("2028-02-28", 1), "2028-02-29");
    assert.equal(daysBetween("2026-12-24", "2027-01-01"), 8);
  });
  test("dayKey is the local day", () => assert.equal(dayKey(new Date(2026, 0, 5, 23, 59)), "2026-01-05"));
  test("isDay refuses days that don't exist", () => {
    assert.ok(isDay("2028-02-29"));
    for (const bad of ["2026-02-30", "2026-13-01", "24-12-2026", "", null, 5]) assert.equal(isDay(bad), false);
  });
  test("labels", () => {
    assert.equal(dueLabel(TODAY, TODAY), "Today");
    assert.equal(dueLabel("2026-12-25", TODAY), "Tomorrow");
    assert.equal(dueLabel("2026-12-23", TODAY), "1 day late");
    assert.equal(dueLabel("2026-12-22", TODAY), "2 days late");
    assert.equal(dueLabel("2026-12-27", TODAY), "Sun 27 Dec");
    assert.equal(longDay("2026-12-25"), "Friday 25 December");
  });
});

describe("parseDraft", () => {
  const parse = (text) => parseDraft(text, TODAY);
  test("reads day, priority and project in any order", () => {
    const expected = { title: "Rotate the API keys", project: "infra", priority: "high", due: "2026-12-25" };
    assert.deepEqual(parse("Rotate the API keys fri !high #infra"), expected);
    assert.deepEqual(parse("#Infra !1 Rotate the API keys by Friday"), expected);
  });
  test("a weekday is always ahead", () => {
    assert.equal(parse("Call thu").due, "2026-12-31");
    assert.equal(parse("Call today").due, TODAY);
    assert.equal(parse("Call wed").due, "2026-12-30");
  });
  test("a day word inside a title stays there", () => {
    assert.deepEqual(parse("Sun shield order"), { title: "Sun shield order", project: null, priority: null, due: null });
    assert.equal(parse("monday").title, "monday");
    assert.equal(parse("monday").due, null);
  });
  test("keeps the day after 'for'", () => {
    assert.deepEqual(parse("Prepare for Monday"), { title: "Prepare for Monday", project: null, priority: null, due: "2026-12-28" });
  });
  test("only known marks are taken out", () => {
    assert.equal(parse("Fix #42 !important !constructor").title, "Fix #42 !important !constructor");
    assert.equal(parse("  ").title, "");
    assert.equal(parse("#infra !low").title, "");
  });
  test("project names", () => {
    assert.equal(normalizeProject(" #Site Launch! "), "site-launch");
    assert.equal(normalizeProject("Café"), "café");
    assert.equal(normalizeProject("#--"), null);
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
  test("sorts by day, then priority, undated last", () => {
    const groups = groupTasks(list, { day: null, project: null }, TODAY);
    assert.deepEqual(ids(groups.todo), ["late", "high", "low", "far", "undated"]);
    assert.deepEqual(ids(groups.doing), ["doing"]);
    assert.deepEqual(ids(groups.done), ["late-done"]);
  });
  test("today's filter includes overdue open tasks; filters combine", () => {
    assert.deepEqual(ids(groupTasks(list, { day: TODAY, project: null }, TODAY).todo), ["late", "high", "low"]);
    assert.deepEqual(ids(groupTasks(list, { day: TODAY, project: "infra" }, TODAY).todo), ["high"]);
    assert.equal(groupTasks(list, { day: TODAY, project: null }, TODAY).done.length, 0);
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
  test("ids are valid for storage and don't repeat", () => {
    const made = Array.from({ length: 2000 }, () => newTaskId());
    assert.equal(new Set(made).size, 2000);
    assert.match(made[0], /^[a-f0-9]{16}$/);
  });
});
