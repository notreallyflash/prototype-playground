// Unit tests for the record form's rules (W2–W4). npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { asSent, buildRequest, changeOf, confirmationOf, contentOf, emptyForm, isStaleCount, previewOf, reasonsFor, rebaseCount, staleCountText, unknownBasis, withBasis } from "./record.mjs";

const form = (kind, amount, extra = {}) => ({ ...emptyForm(kind), amount, ...extra });
const CTX = { requestId: "req-00000001" };

describe("record form", () => {
  test("reasons fit each choice; Counted is a stocktake", () => {
    assert.deepEqual(reasonsFor("received"), ["delivery", "customer-return"]);
    assert.deepEqual(reasonsFor("shipped"), ["order", "internal-use"]);
    assert.deepEqual(reasonsFor("adjusted"), ["damaged", "lost", "found", "correction"]);
    assert.deepEqual(reasonsFor("counted"), ["stocktake"]);
  });

  test("the preview explains the result", () => {
    assert.equal(previewOf(form("received", "24"), 17), "Level 17 → 41");
    assert.equal(previewOf(form("shipped", "4"), 17), "Level 17 → 13");
    assert.equal(previewOf(form("adjusted", "2", { reason: "damaged" }), 17), "Level 17 → 15");
    assert.equal(previewOf(form("adjusted", "2", { reason: "found" }), 17), "Level 17 → 19");
    assert.equal(previewOf(form("adjusted", "2", { reason: "correction", direction: "add" }), 17), "Level 17 → 19");
    assert.equal(previewOf(form("counted", "14"), 17), "Counted 14: −3 (stocktake)");
    assert.equal(previewOf(form("counted", "17"), 17), "Counted 17: matches (stocktake)");
    assert.equal(previewOf(form("counted", "0"), 17), "Counted 0: −17 (stocktake)");
    assert.equal(previewOf(form("shipped", "17"), 17), "Level 17 → 0");
    assert.equal(previewOf(form("shipped", "18"), 17), "Only 17 on hand");
    assert.equal(previewOf(form("adjusted", "20", { reason: "lost" }), 17), "Only 17 on hand");
    for (const amount of ["", "0", "-3", "2.5", "1e3", "1234567", " "]) assert.equal(previewOf(form("received", amount), 17), null, amount);
  });

  test("requests carry the signed change, or for a count the level and the version it was entered against", () => {
    assert.deepEqual(buildRequest(form("received", "24", { note: " PO-1 " }), CTX), { ok: true, body: { requestId: CTX.requestId, type: "received", reason: "delivery", quantity: 24, note: "PO-1" } });
    assert.deepEqual(buildRequest(form("shipped", "4", { reason: "internal-use" }), CTX).body, { requestId: CTX.requestId, type: "shipped", reason: "internal-use", quantity: 4 });
    assert.equal(buildRequest(form("adjusted", "3", { reason: "lost" }), CTX).body.quantity, -3);
    assert.equal(buildRequest(form("adjusted", "3", { reason: "correction", direction: "remove" }), CTX).body.quantity, -3);
    assert.deepEqual(buildRequest(form("counted", "14", { basis: { version: 4, level: 17 } }), CTX).body, { requestId: CTX.requestId, type: "adjusted", reason: "stocktake", countedLevel: 14, version: 4 });
    assert.deepEqual(buildRequest(form("received", ""), CTX), { ok: false, field: "amount", message: "Enter a whole number from 1 to 100,000." });
    assert.equal(buildRequest(form("received", "1", { note: "x".repeat(201) }), CTX).field, "note");
    assert.equal(changeOf(form("counted", "x"), 3), null);
  });

  test("a count keeps the version it was entered against until the user settles it", () => {
    const seen = { version: 5, level: 20 };
    const now = { version: 7, level: 14 };
    const typed = withBasis(form("counted", "1"), seen);
    assert.deepEqual(typed.basis, seen);
    // Typed on, corrected, emptied, or passed through another type: still the first version.
    for (const next of [{ amount: "17" }, { amount: "" }, { note: "Shelf 2" }, { kind: "received", reason: "delivery" }]) {
      const later = withBasis({ ...typed, ...next }, now);
      assert.deepEqual(later.basis, seen, JSON.stringify(next));
      assert.ok(isStaleCount({ ...later, kind: "counted" }, now));
    }
    const kept = rebaseCount(typed, now);
    assert.ok(!isStaleCount(kept, now) && isStaleCount(typed, now) && !isStaleCount(typed, seen));
    assert.equal(contentOf(kept), contentOf(typed), "the same count, so a retry is recognised");
    // Emptied while nothing has changed, it is a new count next time.
    assert.equal(withBasis({ ...typed, amount: "" }, seen).basis, null);
    assert.equal(withBasis(form("received", "5"), seen).basis, null);
  });

  test("a stale count says what changed", () => {
    const counted = form("counted", "17", { basis: { version: 5, level: 1020 } });
    assert.match(staleCountText(counted, { level: 14 }), /was 1,020 and is now 14/);
    assert.match(staleCountText(counted, { level: 1020 }), /still 1,020/);
    assert.match(staleCountText({ ...counted, basis: unknownBasis() }, { level: 14 }), /may have changed.*now 14/);
  });

  test("the confirmation names the product and the new level", () => {
    const product = { name: "Bin liners 50L", level: 41, unit: "box" };
    assert.equal(confirmationOf({ type: "received", reason: "delivery", quantity: 24 }, product), "Received 24 × Bin liners 50L. Level 41 boxes.");
    assert.equal(confirmationOf({ type: "shipped", reason: "order", quantity: -1 }, product), "Shipped 1 × Bin liners 50L. Level 41 boxes.");
    assert.equal(confirmationOf({ type: "adjusted", reason: "damaged", quantity: -2 }, product), "Adjusted −2 × Bin liners 50L (damaged). Level 41 boxes.");
    assert.equal(confirmationOf({ type: "adjusted", reason: "stocktake", quantity: -3, countedLevel: 41 }, product), "Counted 41 × Bin liners 50L: −3. Level 41 boxes.");
  });
});

describe("a count from before a reset", () => {
  const typed = { ...emptyForm("counted"), amount: "14", basis: unknownBasis(7) };
  const sent = { ...typed, basis: { version: 3, level: 7 } };

  test("goes again as the same one was sent", () => {
    assert.deepEqual(asSent(typed, sent).basis, sent.basis);
  });

  test("stays without a version if it wasn't sent, and keeps one of its own", () => {
    assert.equal(asSent(typed, undefined), typed);
    const later = { ...typed, basis: { version: 5, level: 9 } };
    assert.equal(asSent(later, sent), later);
  });
});
