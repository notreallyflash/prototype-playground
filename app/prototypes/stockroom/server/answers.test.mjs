// The page's reading of an answer (outcome.mjs) against the real handlers.
// npm run test:units
import assert from "node:assert/strict";
import { test } from "node:test";
import { isCategory, isFinal, isProduct, isRecorded, readAnswer } from "../outcome.mjs";
import { createCategory, createProduct, recordMovement, updateCategory, updateProduct } from "./handlers.mjs";
import { createStore } from "./store.mjs";

const NOW = Date.UTC(2026, 11, 22, 9);
const read = (status, body, isExpected) => {
  const answer = readAnswer(status, JSON.stringify(body), isExpected);
  return answer.ok ? "saved" : answer.code;
};

test("every answer the server really gives to a change is recognised", () => {
  const store = createStore(NOW);
  let n = 0;
  const base = () => ({ dataSetId: store.dataSetId, requestId: `req-${String(++n).padStart(8, "0")}` });
  const added = { sku: "TST-001", name: "Tape", categoryId: "c_01", unit: "each", unitCost: 1, reorderPoint: 1 };
  const delivery = { type: "received", reason: "delivery", quantity: 5 };
  const cases = [
    ["saved", isProduct, createProduct(store, { body: { ...base(), ...added } }, NOW)],
    ["duplicate_sku", isProduct, createProduct(store, { body: { ...base(), ...added } }, NOW)],
    ["category_not_found", isProduct, createProduct(store, { body: { ...base(), ...added, sku: "TST-002", categoryId: "c_99" } }, NOW)],
    ["saved", isProduct, updateProduct(store, { id: "p_061", body: { ...base(), version: 1, name: "Tapes" } }, NOW)],
    ["version_conflict", isProduct, updateProduct(store, { id: "p_061", body: { ...base(), version: 1, name: "Other" } }, NOW)],
    ["saved", isRecorded, recordMovement(store, { id: "p_061", body: { ...base(), ...delivery } }, NOW)],
    ["insufficient_stock", isRecorded, recordMovement(store, { id: "p_061", body: { ...base(), type: "shipped", reason: "order", quantity: 6 } }, NOW)],
    ["validation_failed", isRecorded, recordMovement(store, { id: "p_061", body: { ...base(), ...delivery, quantity: 0 } }, NOW)],
    ["not_found", isRecorded, recordMovement(store, { id: "p_099", body: { ...base(), ...delivery } }, NOW)],
    ["data_reset", isRecorded, recordMovement(store, { id: "p_061", body: { ...base(), ...delivery, dataSetId: "old" } }, NOW)],
    ["saved", isCategory, createCategory(store, { body: { ...base(), name: "Garden" } })],
    ["duplicate_category", isCategory, createCategory(store, { body: { ...base(), name: "Garden" } })],
    ["saved", isCategory, updateCategory(store, { id: "c_01", body: { ...base(), version: 1, name: "Packing" } })],
  ];
  for (const [expected, isExpected, { status, body }] of cases) {
    assert.equal(read(status, body, isExpected), expected);
    if (expected !== "saved") assert.ok(isFinal({ status, code: expected }), expected);
  }
});
