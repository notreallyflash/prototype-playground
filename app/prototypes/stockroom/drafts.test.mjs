// Unsaved input as plain data. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { describeEdit, describeEntry, editKey, isProductChanged, isUnanswered, parseKey, readCategoryDraft, readNewCategory, readProductDraft, readRecordDraft, rebase, recordKey, staysUnanswered, toStored } from "./drafts.mjs";
import { amountOf, emptyForm } from "./record.mjs";

const VALUES = { name: "Box", sku: "BOX", categoryId: "c_01", unit: "each", unitCost: "1.00", reorderPoint: "5", openingLevel: "" };
const RECORD = { form: { ...emptyForm(), amount: "24", note: "PO-1" }, requestId: "req-00000001", unanswered: false, saving: false, problem: null, name: "Box", sku: "BOX" };
const EDIT = { values: { ...VALUES, name: "Small box" }, base: VALUES, version: 3, categoryName: "Packaging", dataSetId: "d1", requestId: null, unanswered: false, saving: false, problem: null, name: "Box" };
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

  test("stored while being sent, they come back as unanswered with the same request id", () => {
    const back = readRecordDraft(roundTrip({ ...RECORD, saving: true }));
    assert.deepEqual([back.unanswered, back.saving, back.requestId], [true, false, RECORD.requestId]);
  });

  test("an unanswered request is remembered even once its text is cleared", () => {
    assert.equal(readRecordDraft({ ...RECORD, form: emptyForm(), unanswered: true }).requestId, RECORD.requestId);
    assert.equal(readRecordDraft({ ...RECORD, form: emptyForm() }), null);
  });

  test("anything corrupt becomes no draft, or a valid one", () => {
    for (const raw of [null, 5, "x", [], {}, { form: 1 }, { form: { kind: "moved", amount: "3" } }]) assert.equal(readRecordDraft(raw), null);
    for (const raw of [null, {}, { values: VALUES }, { values: VALUES, base: VALUES, version: "1" }]) assert.equal(readProductDraft(raw), null);
    for (const raw of [null, {}, { text: 5 }]) assert.ok(readNewCategory(raw) === null && readCategoryDraft(raw) === null);
    const odd = readRecordDraft({ form: { kind: "shipped", amount: "3", reason: "delivery", direction: 7, note: null } });
    assert.deepEqual(odd.form, { ...emptyForm("shipped"), amount: "3" });
  });

  test("only no answer, or a server failure, leaves it unknown whether it was saved", () => {
    assert.ok(isUnanswered({ status: 0, code: "network" }) && isUnanswered({ status: 500, code: "internal" }));
    for (const error of [{ status: 503, code: "demo_full" }, { status: 409, code: "version_conflict" }, { status: 401, code: "x" }]) assert.equal(isUnanswered(error), false);
  });

  test("signed out on the retry, the first send is still unsettled; a refusal by the store settles it", () => {
    const signedOut = { status: 401, code: "unauthorized" };
    assert.deepEqual([staysUnanswered(signedOut, true), staysUnanswered(signedOut, false)], [true, false]);
    assert.equal(staysUnanswered({ status: 409, code: "insufficient_stock" }, true), false);
    assert.equal(staysUnanswered({ status: 0, code: "network" }, false), true);
  });

  test("the user's changes go on top of the latest product; the same field changed twice is a clash", () => {
    const mine = { ...VALUES, name: "Mine" };
    assert.deepEqual(rebase(mine, VALUES, { ...VALUES, reorderPoint: "9" }), { values: { ...mine, reorderPoint: "9" }, clash: false });
    assert.deepEqual(rebase(mine, VALUES, { ...VALUES, name: "Theirs" }), { values: mine, clash: true });
    assert.equal(rebase(mine, VALUES, mine).clash, false, "the same change");
  });

  test("say what they hold", () => {
    assert.equal(describeEntry(RECORD.form), "Received 24 · PO-1");
    assert.equal(describeEntry({ ...emptyForm(), note: "PO-1" }), "Received (no quantity) · PO-1");
    assert.equal(describeEdit(EDIT), "Name: Small box");
    assert.ok(isProductChanged(EDIT) && !isProductChanged({ ...EDIT, values: VALUES }));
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
