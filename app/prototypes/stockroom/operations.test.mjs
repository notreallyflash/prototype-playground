// Requests whose answers may never come. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { attemptFor, reportOn, settle, unansweredIn, unrecordedAfter } from "./operations.mjs";

let n = 0;
const newId = () => `id-${++n}`;
const what = (content, dataSetId = "d1") => ({ content, label: content, input: content, dataSetId });
const LOST = { status: 0, code: "network" };
const ids = (operations) => operations.map((o) => o.id);
/** Sends `content` and gets `error` (null: saved) back. */
const step = (unsettled, content, error, dataSetId, recorded) => {
  const attempt = attemptFor(unsettled, what(content, dataSetId), newId);
  return { attempt, left: settle(attempt.unsettled, attempt, error, { recorded }) };
};

describe("operations", () => {
  test("unanswered and sent again unchanged, it keeps its id; other content gets its own and names the first", () => {
    const first = step([], "7", LOST);
    const id = first.attempt.operation.id;
    assert.deepEqual(ids(first.left), [id]);
    const again = attemptFor(first.left, what("7"), newId);
    assert.deepEqual([again.operation.id, again.retry, again.replaces], [id, true, []]);
    const other = attemptFor(first.left, what("8"), newId);
    assert.notEqual(other.operation.id, id);
    assert.deepEqual([other.retry, other.replaces, ids(other.unsettled)], [false, [id], [id, other.operation.id]]);
  });

  test("an edit sent again for an older version is still remembered for the latest one it was sent for", () => {
    const at = (unsettled, version) => attemptFor(unsettled, { ...what("B"), version }, newId, { edit: true });
    const first = at([], 2);
    const again = at(first.unsettled, 1);
    assert.deepEqual([again.operation.id, again.operation.version], [first.operation.id, 2]);
    assert.equal(at(again.unsettled, 3).operation.version, 3);
  });

  test("turned away, one copy says nothing about the next one sent", () => {
    const first = attemptFor([], what("7"), newId);
    const again = attemptFor(first.unsettled, what("7"), newId);
    const signedOut = { status: 401, code: "signed_out" };
    assert.deepEqual(ids(settle(again.unsettled, first, signedOut)), [first.operation.id]);
    assert.deepEqual(settle(first.unsettled, first, signedOut), []);
  });

  test("once saved, the same content is a new operation", () => {
    const first = step([], "7", null);
    assert.deepEqual(first.left, []);
    assert.notEqual(attemptFor(first.left, what("7"), newId).operation.id, first.attempt.operation.id);
  });

  test("saved, already recorded or reset settles it and what it replaced", () => {
    const { left } = step([], "7", LOST);
    for (const error of [null, { status: 409, code: "already_recorded" }, { status: 409, code: "data_reset" }]) assert.deepEqual(step(left, "8", error).left, []);
  });

  test("a refusal on the first try settles it; an earlier unanswered one stays", () => {
    const { left } = step([], "7", LOST);
    assert.deepEqual(step([], "7", { status: 409, code: "insufficient_stock" }).left, []);
    assert.deepEqual(step(left, "8", { status: 409, code: "insufficient_stock" }).left, left);
  });

  test("saving another says which unanswered ones it replaced", () => {
    const { left } = step([], "7", LOST);
    assert.deepEqual(unrecordedAfter(step(left, "8", null).attempt), left);
    assert.deepEqual(unrecordedAfter(step(left, "7", null).attempt), []);
  });

  test("refused because an earlier one was recorded, it says which others never were", () => {
    const { left: one } = step([], "7", LOST);
    const { left: two } = step(one, "9", LOST);
    const [seven, nine] = two;
    const already = { status: 409, code: "already_recorded" };
    const third = step(two, "4", already, undefined, [nine.id]);
    assert.deepEqual([unrecordedAfter(third.attempt, [nine.id]), third.left], [[seven], []]);
    assert.deepEqual(unrecordedAfter(step(two, "4", already).attempt, [seven.id]), [nine]);
    // Sent again and found recorded, the same goes for the ones it names.
    assert.deepEqual(unrecordedAfter(step(two, "9", null).attempt, [nine.id]), [seven]);
  });

  test("another one that was recorded too waits until the user is told", () => {
    const { left: one } = step([], "7", LOST);
    const { left: two } = step(one, "9", LOST);
    const [seven, nine] = two;
    const both = step(two, "4", { status: 409, code: "already_recorded" }, undefined, [seven.id, nine.id]);
    assert.deepEqual([unrecordedAfter(both.attempt, [seven.id, nine.id]), both.left], [[], [nine]]);
  });

  test("an edit sent again remembers the version it was last sent for", () => {
    const first = attemptFor([], { ...what("x"), version: 1 }, newId, { edit: true });
    const again = attemptFor(first.unsettled, { ...what("x"), version: 2 }, newId, { edit: true });
    assert.deepEqual([again.operation.id, again.operation.version, again.unsettled], [first.operation.id, 2, [again.operation]]);
  });

  test("a refused retry is over: the same again is a new operation", () => {
    const { left } = step([], "7", LOST);
    for (const error of [{ status: 409, code: "insufficient_stock" }, { status: 409, code: "refused" }, { status: 409, code: "replaced" }, { status: 404, code: "category_not_found" }, { status: 503, code: "demo_full" }]) {
      const after = step(left, "7", error).left;
      assert.deepEqual(after, [], error.code);
      const again = attemptFor(after, what("7"), newId);
      assert.notEqual(again.operation.id, left[0].id);
      assert.deepEqual(again.replaces, []);
    }
  });

  test("signed out on the retry, the first try is as unknown as before", () => {
    const { left } = step([], "7", LOST);
    assert.deepEqual(ids(step(left, "7", { status: 401, code: "signed_out" }).left), ids(left));
    assert.deepEqual(ids(step(left, "7", LOST).left), ids(left));
  });

  test("a reset leaves nothing from before it to retry or replace", () => {
    const { left } = step([], "7", LOST);
    assert.equal(unansweredIn(left, "d2"), null);
    const attempt = attemptFor(left, what("7", "d2"), newId);
    assert.notEqual(attempt.operation.id, left[0].id);
    assert.deepEqual(attempt.replaces, []);
  });

  test("an answer that isn't the server's own word settles nothing", () => {
    for (const error of [LOST, { status: 408, code: "unreadable" }, { status: 409, code: "unreadable" }, { status: 400, code: "unknown" }, { status: 404, code: "unreadable" }, { status: 401, code: "unreadable" }, { status: 503, code: "unreadable" }, { status: 500, code: "internal" }, { status: 502, code: "insufficient_stock" }]) {
      const { attempt, left } = step([], "7", error);
      assert.deepEqual(ids(left), [attempt.operation.id], JSON.stringify(error));
      assert.equal(attemptFor(left, what("7"), newId).operation.id, attempt.operation.id);
    }
  });

  test("edits: going back to an earlier value is a new edit, and a decision about the latest settles the rest", () => {
    const edit = { edit: true };
    const send = (unsettled, content, error) => {
      const attempt = attemptFor(unsettled, what(content), newId, edit);
      return { attempt, left: settle(attempt.unsettled, attempt, error, edit) };
    };
    const once = send([], "once", LOST);
    const twice = send(once.left, "twice", LOST);
    assert.equal(send(twice.left, "twice", LOST).attempt.operation.id, twice.attempt.operation.id, "the latest is retried");
    const back = send(twice.left, "once", null);
    assert.notEqual(back.attempt.operation.id, once.attempt.operation.id);
    assert.deepEqual([back.attempt.replaces, back.left], [ids(twice.left), []]);
    assert.deepEqual(send(once.left, "x", { status: 409, code: "duplicate_sku" }).left, []);
    assert.deepEqual(send(once.left, "x", { status: 400, code: "validation_failed" }).left, once.left, "never reached the ids");
    assert.deepEqual(send(once.left, "x", { status: 401, code: "signed_out" }).left, once.left);
  });

  test("never names more than the server takes", () => {
    let left = [];
    for (let i = 0; i < 14; i++) ({ left } = step(left, `q${i}`, LOST));
    const attempt = attemptFor(left, what("last"), newId);
    assert.deepEqual(attempt.replaces, ids(left).slice(-10));
    assert.equal(settle(attempt.unsettled, attempt, null).length, 4, "the rest wait for the next");
  });
});

describe("what a failed attempt says", () => {
  const send = (left, text) => attemptFor(left, what(text), newId);
  const TURNED = { status: 401, code: "signed_out" };

  test("it may have been saved, while nothing else has settled it", () => {
    const attempt = send([], "a");
    assert.deepEqual(reportOn(attempt.unsettled, attempt, LOST), { unknown: true, told: false });
  });

  test("a refusal is said, and isn't in doubt", () => {
    const attempt = send([], "a");
    assert.deepEqual(reportOn(attempt.unsettled, attempt, { status: 409, code: "refused" }), { unknown: false, told: false });
  });

  test("nothing, once another answer has settled it", () => {
    const attempt = send([], "a");
    assert.deepEqual(reportOn([], attempt, LOST, { settled: true }), { unknown: false, told: true });
  });

  test("nothing for a copy turned away while the next one is on its way, which will say", () => {
    const first = send([], "a");
    const second = send(first.unsettled, "a");
    assert.equal(reportOn(second.unsettled, first, TURNED, { sending: true }).told, true);
    assert.equal(reportOn(second.unsettled, first, LOST, { sending: true }).told, true);
    assert.deepEqual(reportOn(second.unsettled, first, TURNED), { unknown: true, told: false });
  });
});
