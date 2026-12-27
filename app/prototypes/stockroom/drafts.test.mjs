// Unsaved input as plain data. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { describeEdit, describeEntry, editKey, isOwnSave, isProductChanged, parseKey, readCategoryDraft, readNewCategory, readProductDraft, readRecordDraft, rebase, recordKey, toStored } from "./drafts.mjs";
import { amountOf, contentOf, emptyForm, isStaleCount } from "./record.mjs";

const VALUES = { name: "Box", sku: "BOX", categoryId: "c_01", unit: "each", unitCost: "1.00", reorderPoint: "5", openingLevel: "" };
const FORM = { ...emptyForm(), amount: "24", note: "PO-1" };
const OPERATION = { id: "req-00000001", content: "{}", label: "Received 24", input: FORM, dataSetId: "d1" };
const RECORD = { form: FORM, unsettled: [OPERATION], sending: null, problem: null, kept: true, name: "Box", sku: "BOX" };
const EDIT = { values: { ...VALUES, name: "Small box" }, base: VALUES, version: 3, sent: [], categoryName: "Packaging", dataSetId: "d1", unsettled: [], sending: null, problem: null, kept: true, name: "Box" };
const roundTrip = (draft) => JSON.parse(JSON.stringify(toStored(draft)));

describe("drafts", () => {
  test("belong to one product in one data set", () => {
    assert.notEqual(recordKey("d1", "p_061"), recordKey("d2", "p_061"));
    assert.deepEqual(parseKey(recordKey("d1", "p_061")), { kind: "record", dataSetId: "d1", id: "p_061" });
    assert.deepEqual(parseKey(editKey("d1", "p_061")), { kind: "edit", dataSetId: "d1", id: "p_061" });
    assert.equal(parseKey("new-product"), null);
  });

  test("come back from storage as they were", () => {
    assert.deepEqual(readRecordDraft(roundTrip(RECORD)), RECORD);
    assert.deepEqual(readProductDraft(roundTrip(EDIT)), EDIT);
  });

  test("what belongs to one page isn't stored: an attempt being sent comes back unsettled", () => {
    const back = readRecordDraft(roundTrip({ ...RECORD, sending: "token", problem: { kind: "form", message: "x" } }));
    assert.deepEqual([back.sending, back.problem, back.unsettled], [null, null, [OPERATION]]);
    const empty = { ...RECORD, form: { ...FORM, amount: "", note: "" }, unsettled: [] };
    for (const kind of ["already", "unrecorded"]) {
      const problem = { kind, message: "Received 7", again: FORM };
      assert.deepEqual(readRecordDraft(roundTrip({ ...empty, problem })).problem, problem, "what became of an entry is kept");
      assert.equal(readRecordDraft(roundTrip({ ...empty, problem: { kind } })), null);
    }
    const rename = { text: "Garden", name: "Tools", version: 1, editing: true, unsettled: [{ ...OPERATION, input: "Garden" }], sending: "token", problem: null };
    assert.deepEqual(readCategoryDraft(roundTrip(rename)), { ...rename, sending: null });
    assert.equal(readCategoryDraft(roundTrip({ ...rename, editing: false })).editing, false);
  });

  test("a count comes back with the version it was entered against; one without has to be confirmed", () => {
    const counted = { ...emptyForm("counted"), amount: "17", basis: { version: 5, level: 20 } };
    const back = (form) => readRecordDraft(roundTrip({ ...RECORD, form, unsettled: [{ ...OPERATION, input: form }] }));
    assert.deepEqual([back(counted).form, back(counted).unsettled[0].input], [counted, counted]);
    for (const basis of [undefined, null, 5, {}, { version: "5" }, { version: 1.5 }]) {
      const { form } = back({ ...counted, basis });
      assert.ok(isStaleCount(form, { version: 5 }) && isStaleCount(form, { version: 1 }), JSON.stringify(basis));
    }
  });

  test("an unanswered entry is remembered even once its text is cleared", () => {
    const cleared = readRecordDraft({ ...RECORD, form: emptyForm() });
    assert.deepEqual([cleared.unsettled, cleared.kept], [[OPERATION], false]);
    assert.equal(readRecordDraft({ ...RECORD, form: emptyForm(), unsettled: [] }), null);
    assert.deepEqual(readNewCategory({ text: "", unsettled: [{ ...OPERATION, input: "Garden" }] }).unsettled[0].input, "Garden");
  });

  test("anything corrupt becomes no draft, or a valid one", () => {
    for (const raw of [null, 5, "x", [], {}, { form: 1 }, { form: { kind: "moved", amount: "3" } }]) assert.equal(readRecordDraft(raw), null);
    for (const raw of [null, {}, { values: VALUES }, { values: VALUES, base: VALUES, version: "1" }]) assert.equal(readProductDraft(raw), null);
    for (const raw of [null, {}, { text: 5 }]) assert.ok(readNewCategory(raw) === null && readCategoryDraft(raw) === null);
    for (const unsettled of [5, [null], [{}], [{ ...OPERATION, id: 5 }], [{ ...OPERATION, input: 5 }]]) assert.deepEqual(readRecordDraft({ ...RECORD, unsettled }).unsettled, []);
    const odd = readRecordDraft({ form: { kind: "shipped", amount: "3", reason: "delivery", direction: 7, note: null } });
    assert.deepEqual(odd.form, { ...emptyForm("shipped"), amount: "3" });
  });

  test("the user's changes go on top of the latest product; the same field changed twice is a clash", () => {
    const at = (latest) => rebase(EDIT, latest, 4);
    const taken = at({ ...VALUES, reorderPoint: "9" });
    assert.deepEqual([taken.draft.values, taken.draft.version, taken.clashes], [{ ...EDIT.values, reorderPoint: "9" }, 4, []]);
    const clash = at({ ...VALUES, name: "Theirs" });
    assert.deepEqual([clash.draft.values.name, clash.clashes], ["Small box", ["name"]]);
    assert.deepEqual(at(EDIT.values).clashes, [], "the same change");
  });

  test("the old value put back over an unanswered save is a change, and stays one", () => {
    const sent = { ...VALUES, name: "Small box" };
    const undone = { ...EDIT, values: VALUES, sent: [sent] };
    assert.ok(isProductChanged(undone));
    assert.equal(describeEdit(undone), "Name: Box");
    // The save turns out to be in place, along with someone else's change.
    const latest = { ...sent, reorderPoint: "9" };
    const { draft, clashes } = rebase(undone, latest, 4);
    assert.deepEqual([draft.values, clashes], [{ ...VALUES, reorderPoint: "9" }, []]);
    assert.ok(isProductChanged(draft));
    // Someone else's name is a clash, not the user's own.
    assert.deepEqual(rebase(undone, { ...VALUES, name: "Theirs" }, 4).clashes, ["name"]);
  });

  test("only the user's own unanswered save may be saved over without asking", () => {
    const sent = { ...VALUES, name: "Small box" };
    const draft = { ...EDIT, values: VALUES, sent: [sent] };
    assert.ok(isOwnSave(draft, sent));
    assert.equal(isOwnSave(draft, { ...sent, reorderPoint: "9" }), false);
    assert.equal(isOwnSave({ ...draft, sent: [] }, sent), false);
  });

  test("an unanswered edit that is in place is settled", () => {
    const sent = { ...VALUES, name: "Small box" };
    const draft = { ...EDIT, values: VALUES, sent: [], unsettled: [{ ...OPERATION, input: sent }] };
    assert.deepEqual(rebase(draft, sent, 4).draft.unsettled, []);
    assert.equal(rebase(draft, { ...VALUES, name: "Theirs" }, 4).draft.unsettled.length, 1);
  });

  test("say what they hold", () => {
    assert.equal(describeEntry(RECORD.form), "Received 24 · PO-1");
    assert.equal(describeEntry({ ...emptyForm(), note: "PO-1" }), "Received (no quantity) · PO-1");
    assert.equal(describeEntry({ ...emptyForm("adjusted"), amount: "2", reason: "lost" }), "Adjusted 2 (lost)");
    assert.equal(describeEntry({ ...emptyForm("adjusted"), amount: "2", reason: "correction", direction: "add" }), "Adjusted 2 (correction, add)");
    assert.equal(describeEdit(EDIT), "Name: Small box");
    assert.ok(isProductChanged(EDIT) && !isProductChanged({ ...EDIT, values: VALUES }));
  });
});

describe("what an entry records", () => {
  test("is equal however it is typed, and differs with anything that is recorded", () => {
    const content = (form) => contentOf({ ...FORM, ...form });
    assert.equal(content({ amount: "1,000" }), content({ amount: " 1000 ", note: " PO-1 " }));
    const others = [{}, { amount: "25" }, { note: "" }, { kind: "shipped", reason: "order" }, { kind: "adjusted", reason: "lost" }, { kind: "adjusted", reason: "damaged" }, { kind: "adjusted", reason: "correction", direction: "add" }, { kind: "adjusted", reason: "correction" }, { kind: "counted" }, { kind: "counted", amount: "25" }].map(content);
    assert.equal(new Set(others).size, others.length);
    assert.equal(content({ amount: "x" }), null);
  });
});

describe("amounts", () => {
  test("a comma for thousands is read, anything ambiguous refused", () => {
    const amount = (text, kind = "received") => amountOf({ ...emptyForm(kind), amount: text });
    assert.deepEqual(["1,000", " 24 ", "100000", "100,000"].map((t) => amount(t)), [1000, 24, 100000, 100000]);
    assert.deepEqual(["1,00", "1.000", "1 000", ",5", "-3", "0", "100001", ""].map((t) => amount(t)), Array(8).fill(null));
    assert.deepEqual([amount("0", "counted"), amount("150,000", "counted")], [0, 150000]);
  });
});
