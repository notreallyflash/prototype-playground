// Clicks that repeat, and buttons that move under them. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createPressGuard, SETTLE_MS } from "./press-guard.mjs";

const at = (key, label, left, top) => ({ key, label, left, top });
const REVIEW = {};
const MINE = {};
const SAVE = {};

/** Review pressed at t = 0; 100 ms later its place is taken by another button. */
function swapped() {
  const guard = createPressGuard();
  guard.look([at(REVIEW, "Review", 100, 100), at(SAVE, "Save", 300, 300)], 0);
  assert.ok(guard.press({ key: REVIEW, x: 110, y: 110 }, 0));
  guard.look([at(MINE, "Replace with mine", 90, 100), at(SAVE, "Save", 300, 300)], 100);
  return guard;
}

describe("press guard", () => {
  test("a second press at the same spot doesn't press what has just come there", () => {
    assert.equal(swapped().press({ key: MINE, x: 112, y: 108 }, 200), false);
  });

  test("nor do any after it, until the user has stopped for a moment", () => {
    const guard = swapped();
    let now = 200;
    for (; now < 3000; now += 200) assert.equal(guard.press({ key: MINE, x: 110, y: 110 }, now), false, `${now}`);
    assert.equal(guard.press({ key: MINE, x: 110, y: 110 }, now - 200 + SETTLE_MS), true);
  });

  test("a press somewhere else, or once it has been there a while, goes through", () => {
    assert.equal(swapped().press({ key: MINE, x: 160, y: 110 }, 200), true);
    assert.equal(swapped().press({ key: MINE, x: 110, y: 110 }, 100 + SETTLE_MS), true);
  });

  test("a button that moved there counts as new, and so does one with a new label", () => {
    const guard = createPressGuard();
    guard.look([at(REVIEW, "Done", 100, 100), at(MINE, "Dismiss", 100, 180)], 0);
    guard.press({ key: REVIEW, x: 110, y: 110 }, 0);
    guard.look([at(MINE, "Dismiss", 100, 100), at(SAVE, "x", 0, 0)], 50);
    assert.equal(guard.press({ key: MINE, x: 110, y: 110 }, 150), false);
    guard.look([at(MINE, "Record another", 100, 100)], 2000);
    assert.equal(guard.press({ key: MINE, x: 110, y: 110 }, 2100), false);
  });

  test("a button turned into another in place is another button", () => {
    const guard = createPressGuard();
    guard.look([at(REVIEW, "Review", 100, 100)], 0);
    guard.press({ key: REVIEW, x: 110, y: 110 }, 0);
    guard.look([at(REVIEW, "Replace with mine", 100, 100)], 100);
    assert.equal(guard.press({ key: REVIEW, x: 110, y: 110 }, 200), false);
    assert.equal(guard.press({ key: REVIEW, x: 110, y: 110 }, 400), false);
  });

  test("pressing the same button again is left to the button", () => {
    const guard = createPressGuard();
    guard.look([at(SAVE, "Save", 300, 300)], 0);
    assert.equal(guard.press({ key: SAVE, x: 310, y: 310 }, 0), true);
    guard.look([at(SAVE, "Saving…", 300, 300)], 100); // off meanwhile: it can't be pressed
    guard.look([at(SAVE, "Save", 300, 305)], 200);
    assert.equal(guard.press({ key: SAVE, x: 310, y: 310 }, 200), true);
  });

  test("a button that was covered counts as new once it can be reached", () => {
    const guard = createPressGuard();
    guard.look([at(REVIEW, "Close", 100, 100)], 0);
    guard.press({ key: REVIEW, x: 110, y: 110 }, 0);
    guard.look([], 100); // the sheet is closing
    guard.look([at(SAVE, "Sign out", 95, 95)], 300);
    assert.equal(guard.isStray({ key: SAVE, x: 110, y: 110 }, 400), true);
    assert.equal(guard.press({ key: SAVE, x: 110, y: 110 }, 400), false);
    assert.equal(guard.press({ key: SAVE, x: 110, y: 110 }, 400 + SETTLE_MS), true);
  });

  test("so does one that was there before it was covered", () => {
    const guard = createPressGuard();
    guard.look([at(REVIEW, "Close", 100, 100), at(SAVE, "Reset", 120, 100)], 0);
    guard.press({ key: REVIEW, x: 110, y: 110 }, 0);
    guard.look([], 100);
    guard.look([at(SAVE, "Reset", 120, 100)], 1000);
    assert.equal(guard.press({ key: SAVE, x: 125, y: 110 }, 1100), false);
  });

  test("after a scroll nothing counts as moved", () => {
    const guard = swapped();
    guard.forget();
    guard.look([at(MINE, "Replace with mine", 90, 100)], 150);
    assert.equal(guard.press({ key: MINE, x: 110, y: 110 }, 200), true);
  });
});
