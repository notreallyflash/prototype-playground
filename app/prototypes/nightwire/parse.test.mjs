// Unit tests for quick add and its dates. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { findDay } from "./day-phrase.mjs";
import { normalizeProject, parseLine } from "./parse.mjs";

const TODAY = "2026-12-24"; // a Thursday
const parse = (text, choices, filter, today = TODAY) => parseLine(text, today, choices, filter);
const dueOf = (text) => parse(text).found.find(({ kind }) => kind === "due");

describe("days that are applied", () => {
  const cases = {
    "Call Sam today": ["Call Sam", "2026-12-24"],
    "Call Sam tomorrow": ["Call Sam", "2026-12-25"],
    "Call Sam tmr": ["Call Sam", "2026-12-25"],
    "Call Sam fri": ["Call Sam", "2026-12-25"],
    "Call Sam fri.": ["Call Sam", "2026-12-25"],
    "Call Sam thu": ["Call Sam", "2026-12-31"],
    "Call Sam on Friday": ["Call Sam", "2026-12-25"],
    "Call Sam by sun": ["Call Sam", "2026-12-27"],
    "Call Sam due by monday": ["Call Sam", "2026-12-28"],
    "Call Sam this weekend": ["Call Sam", "2026-12-26"],
    "Call Sam next week": ["Call Sam", "2026-12-27"],
    "Call Sam next friday": ["Call Sam", "2027-01-01"],
    "Call Sam next monday": ["Call Sam", "2026-12-28"],
    "Call Sam this friday": ["Call Sam", "2026-12-25"],
    "Call Sam due in 3 days": ["Call Sam", "2026-12-27"],
    "Pay rent 1 jan": ["Pay rent", "2027-01-01"],
    "Pay rent Jan 1st": ["Pay rent", "2027-01-01"],
    "Pay rent 24 dec": ["Pay rent", "2026-12-24"],
    "Pay rent fri 1 January": ["Pay rent", "2027-01-01"],
    "Pay rent 5 mar 2028": ["Pay rent", "2028-03-05"],
    "Pay rent 29 feb": ["Pay rent", "2028-02-29"],
    "Pay rent on 2027-01-05": ["Pay rent", "2027-01-05"],
    "Stop by friday": ["Stop by", "2026-12-25"],
    "The rent is due friday": ["The rent is due friday", "2026-12-25"],
    // Times aren't stored, so they stay readable.
    "Call Sam fri 3pm": ["Call Sam 3pm", "2026-12-25"],
    "Call Sam tomorrow at 10:30": ["Call Sam at 10:30", "2026-12-25"],
  };
  for (const [text, [title, due]] of Object.entries(cases)) {
    test(text, () => {
      const line = parse(text);
      assert.deepEqual([line.title, line.due], [title, due]);
    });
  }
});

describe("ordinary titles keep every word and get no day", () => {
  const titles = [
    "Get some sun", "The day we wed", "Where she sat", "Read about Monday", "Plan next week", "Plan tomorrow", "Prepare for Monday",
    "Watch Freaky Friday", "Watch Ghostly Friday", "Listen to Blue Monday", "Read USA Today", "Watch Edge of Tomorrow", "Black Friday", "Shop black friday", "Buy The Sun",
    "Water plants every monday", "Notes from last friday", "Learn Spanish in 3 months", "Run 5k in 30 days", "Reflect on today", "Work on next week",
    "Sun shield order", "Friday report", "tomorrow", "next friday", "by friday", "Fix bug 31 feb", "Fix bug 2026-02-30", "Lunch sat 25 dec", "Ship in may", "Ask May", "March 5", "Use 1/2 cup",
    "Compare today and tomorrow", "Open mon - fri", "Review jan 5", "Taxes 5 apr 2020", "Fix #42 !important !constructor",
  ];
  for (const title of titles) test(title, () => assert.deepEqual([parse(title).title, parse(title).due], [title, null]));

  // Found by trying titles the rules weren't written around.
  const tricky = [
    "Email Ana re: friday", "Email Ana re friday", "Write about the best day of the week, friday", "Remove banner saying ends friday", "Change opening hours to close sunday",
    "Finish chapter 3 mar", "Test version 2 dec", "Rewatch Independence Day 4 july", "Check what happens on 1 jan", "Look into who is on friday", "Name the character Wednesday",
    "Set status to back monday", "Tell Joe I'm free thursday", "Buy a gift for joe's birthday 5 may", "Read the man called Thursday", "Order pizza friday night", "Rename robot to friday",
  ];
  for (const title of tricky) test(title, () => assert.deepEqual([parse(title).title, parse(title).due], [title, null]));

  test("what might be a day is offered, and what can't be isn't", () => {
    for (const text of ["Get some sun", "Plan next week", "Watch Ghostly Friday", "Learn Spanish in 3 months", "Prepare for Monday"]) assert.equal(dueOf(text)?.applied, false, text);
    for (const text of ["Shop black friday", "Water plants every monday", "Notes from last friday", "Fix bug 31 feb", "tomorrow"]) assert.equal(dueOf(text), undefined, text);
  });
});

describe("choices", () => {
  test("a rejected day goes back to its place and is still offered", () => {
    const line = parse("Call Sam by fri !high 3pm", { "due:by fri": false });
    assert.deepEqual([line.title, line.due, line.priority], ["Call Sam by fri 3pm", null, "high"]);
    assert.equal(line.found[0].applied, false);
  });
  test("rejecting 'next friday' doesn't turn into 'friday'", () => assert.equal(parse("Call next friday", { "due:next friday": false }).due, null));
  test("an accepted offer applies; words the title needs stay", () => {
    assert.deepEqual([parse("Call sat", { "due:sat": true }).title, parse("Call sat", { "due:sat": true }).due], ["Call", "2026-12-26"]);
    const plan = parse("Plan next week", { "due:next week": true });
    assert.deepEqual([plan.title, plan.due], ["Plan next week", "2026-12-27"]);
  });
  test("project and priority can be rejected too", () => {
    const line = parse("Learn c #sharp !low", { "project:#sharp": false, "priority:!low": false });
    assert.deepEqual([line.title, line.project, line.priority], ["Learn c #sharp !low", null, null]);
  });
  test("active filters are shown as found, and give way to the line", () => {
    const filter = { day: "2026-12-27", project: "launch" };
    assert.deepEqual([parse("Order cake", {}, filter).due, parse("Order cake", {}, filter).project], ["2026-12-27", "launch"]);
    assert.deepEqual([parse("Order cake fri #infra", {}, filter).due, parse("Order cake fri #infra", {}, filter).project], ["2026-12-25", "infra"]);
    assert.equal(parse("Order cake", { "filter:project": false }, filter).project, null);
  });
});

describe("marks", () => {
  test("day, priority and project in any order", () => {
    for (const text of ["Rotate the API keys fri !high #infra", "#Infra !1 Rotate the API keys by Friday"]) {
      const { found, ...rest } = parse(text);
      assert.deepEqual(rest, { title: "Rotate the API keys", project: "infra", priority: "high", due: "2026-12-25" });
      assert.equal(found.length, 3);
    }
  });
  test("a second project stays in the title", () => assert.equal(parse("Fix #a #b").title, "Fix #a"));
  test("nothing but marks has no title", () => {
    assert.equal(parse("  ").title, "");
    assert.equal(parse("#infra !low").title, "");
  });
  test("project names", () => {
    assert.equal(normalizeProject(" #Site Launch! "), "site-launch");
    assert.equal(normalizeProject("Café"), "café");
    assert.equal(normalizeProject("#--"), null);
  });
});

test("a week starts on Sunday", () => {
  const due = (text, today) => findDay(["x", ...text.split(" ")], today)?.due ?? null;
  const [thursday, saturday, sunday, monday] = ["2026-12-31", "2027-01-02", "2027-01-03", "2027-01-04"];
  assert.deepEqual([thursday, saturday, sunday, monday].map((day) => due("next week", day)), ["2027-01-03", "2027-01-03", "2027-01-10", "2027-01-10"]);
  assert.deepEqual([thursday, sunday].map((day) => due("next sunday", day)), ["2027-01-03", "2027-01-10"]);
  assert.deepEqual([thursday, sunday].map((day) => due("next saturday", day)), ["2027-01-09", "2027-01-16"]);
  assert.deepEqual([thursday, sunday, monday].map((day) => due("this sunday", day)), ["2027-01-03", "2027-01-03", "2027-01-10"], "never one that has passed");
  assert.deepEqual([sunday, monday, thursday].map((day) => due("this monday", day)), ["2027-01-04", "2027-01-04", null]);
  assert.deepEqual([thursday, saturday, sunday, monday].map((day) => due("this weekend", day)), [saturday, saturday, "2027-01-09", "2027-01-09"]);
});

test("every day of a year: weekdays are 1 to 7 days ahead, 'next' is in next week", () => {
  for (let i = 0; i < 366; i++) {
    const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
    const ahead = (due) => (Date.parse(due) - Date.parse(day)) / 86_400_000;
    const sunday = ahead(findDay(["x", "next", "week"], day).due);
    for (const name of ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]) {
      const plain = ahead(findDay(["x", name], day).due);
      const next = ahead(findDay(["x", "next", name], day).due);
      assert.ok(plain >= 1 && plain <= 7 && sunday >= 1 && sunday <= 7 && next >= sunday && next < sunday + 7, `${day} ${name} ${plain} ${next}`);
    }
  }
});
