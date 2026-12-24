// Unit tests for edits and undo. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { applyEdit, draftChanges, toDraft, undoChanges } from "./changes.mjs";

const task = (over) => ({ id: "a", title: "A", notes: "", project: null, priority: "medium", due: null, status: "todo", createdAt: "", ...over });

describe("draftChanges", () => {
  test("an untouched form changes nothing, even with untidy stored notes", () => {
    for (const t of [task(), task({ notes: " kept \n", project: "infra", due: "2026-12-24" })]) assert.deepEqual(draftChanges(t, toDraft(t)), {});
  });
  test("reports only what changed, cleaned up", () => {
    const t = task({ project: "infra", due: "2026-12-24" });
    assert.deepEqual(draftChanges(t, { ...toDraft(t), notes: " hi ", project: "#Site Launch", due: "" }), { notes: "hi", project: "site-launch", due: null });
    assert.deepEqual(draftChanges(t, { ...toDraft(t), title: " A " }), {});
    assert.deepEqual(draftChanges(t, { ...toDraft(t), title: " " }), { title: "" });
  });
});

describe("applyEdit", () => {
  test("keeps what another tab changed in other fields", () => {
    const { tasks } = applyEdit([task({ status: "done" }), task({ id: "b" })], task(), { notes: "n" });
    assert.deepEqual(tasks, [task({ status: "done", notes: "n" }), task({ id: "b" })]);
  });
  test("a task deleted meanwhile comes back with the edit", () => {
    assert.deepEqual(applyEdit([], task(), { title: "B" }).tasks, [task({ title: "B" })]);
  });
});

describe("undoChanges", () => {
  const done = { before: task(), after: task({ status: "done" }) };
  test("puts back only the changed field, keeping later edits", () => {
    assert.deepEqual(undoChanges([task({ status: "done", title: "Later" })], [done]), [task({ title: "Later" })]);
  });
  test("returns removed tasks and leaves tasks added since", () => {
    const list = undoChanges([task({ id: "new" })], [{ before: task(), after: null }, { before: task({ id: "b" }), after: null }]);
    assert.deepEqual(list.map(({ id }) => id), ["new", "a", "b"]);
  });
  test("the same list when nothing is left to undo", () => {
    for (const list of [[], [task()], [task({ status: "doing" })]]) assert.equal(undoChanges(list, [done]), list);
    const back = [task({ title: "Restored elsewhere" })];
    assert.equal(undoChanges(back, [{ before: task(), after: null }]), back);
  });
});
