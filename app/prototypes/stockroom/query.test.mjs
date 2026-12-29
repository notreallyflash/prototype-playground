// Unit tests for the list's filters and sort (W5). npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { applyQuery, knownCategory, DEFAULT_QUERY, isFiltered, parseQuery, queryToParams } from "./query.mjs";

const p = (id, name, sku, extra = {}) => ({ id, name, sku, categoryId: "c_01", status: "in-stock", level: 10, daysLeft: null, stockValue: 0, lastMovementAt: null, ...extra });
const PRODUCTS = [
  p("p_1", "Bin liners 50L", "CLN-BIN-50L", { categoryId: "c_02", status: "low", level: 3, daysLeft: 4, stockValue: 3000, lastMovementAt: "2026-12-20T10:00:00.000Z" }),
  p("p_2", "Cardboard box, small", "PKG-BOX-S", { level: 120, daysLeft: 30, stockValue: 5000, lastMovementAt: "2026-12-21T10:00:00.000Z" }),
  p("p_3", "Café filters", "KIT-FILT", { categoryId: "c_05", status: "out", level: 0, daysLeft: 0 }),
  p("p_4", "Cardboard box, large", "PKG-BOX-L", { level: 3, daysLeft: null, stockValue: 300 }),
];
const ids = (query) => applyQuery(PRODUCTS, { ...DEFAULT_QUERY, ...query }).map((x) => x.id);

describe("filters", () => {
  test("search matches name and SKU, every word, ignoring case and accents", () => {
    assert.deepEqual(ids({ q: "box" }), ["p_4", "p_2"]);
    assert.deepEqual(ids({ q: "pkg-box-s" }), ["p_2"]);
    assert.deepEqual(ids({ q: "cafe" }), ["p_3"]);
    assert.deepEqual(ids({ q: "  box   large " }), ["p_4"]);
    assert.deepEqual(ids({ q: "nothing" }), []);
  });

  test("category and status filters combine; attention is low and out", () => {
    assert.deepEqual(ids({ category: "c_02" }), ["p_1"]);
    assert.deepEqual(ids({ status: ["low"] }), ["p_1"]);
    assert.deepEqual(ids({ status: ["low", "out"] }), ["p_1", "p_3"]);
    assert.deepEqual(ids({ status: ["out"], category: "c_02" }), []);
  });
});

describe("sort", () => {
  test("each key, in its natural direction, ties broken by name, stable", () => {
    assert.deepEqual(ids({}), ["p_1", "p_3", "p_4", "p_2"]);
    assert.deepEqual(ids({ dir: "desc" }), ["p_2", "p_4", "p_3", "p_1"]);
    assert.deepEqual(ids({ sort: "level", dir: "asc" }), ["p_3", "p_1", "p_4", "p_2"]);
    assert.deepEqual(ids({ sort: "days", dir: "asc" }), ["p_3", "p_1", "p_2", "p_4"], "no usage last");
    assert.deepEqual(ids({ sort: "value", dir: "desc" }), ["p_2", "p_1", "p_4", "p_3"]);
    assert.deepEqual(ids({ sort: "recent", dir: "desc" }), ["p_2", "p_1", "p_3", "p_4"]);
    const again = ids({ sort: "level", dir: "asc" });
    assert.deepEqual(ids({ sort: "level", dir: "asc" }), again);
  });
});

describe("the URL", () => {
  const params = (text) => new URLSearchParams(text);

  test("round trip, with defaults left out", () => {
    const query = { q: "box", category: "c_01", status: ["low", "out"], sort: "days", dir: "asc" };
    assert.equal(queryToParams(query).toString(), "q=box&category=c_01&status=low%2Cout&sort=days");
    assert.deepEqual(parseQuery(queryToParams(query)), query);
    assert.equal(queryToParams(DEFAULT_QUERY).toString(), "");
    assert.equal(queryToParams({ ...DEFAULT_QUERY, sort: "value", dir: "asc" }).toString(), "sort=value&dir=asc");
  });

  test("a category that no longer exists stops filtering", () => {
    const query = { ...DEFAULT_QUERY, q: "tape", category: "c_99" };
    assert.deepEqual(knownCategory(query, [{ id: "c_01" }]), { ...query, category: null });
    const known = { ...query, category: "c_01" };
    assert.equal(knownCategory(known, [{ id: "c_01" }]), known);
  });

  test("anything else becomes a valid query", () => {
    assert.deepEqual(parseQuery(params("sort=drop+table&dir=sideways&status=lost,out,out")), { ...DEFAULT_QUERY, status: ["out"] });
    assert.deepEqual(parseQuery(params("")), DEFAULT_QUERY);
    assert.equal(parseQuery(params(`q=${"x".repeat(500)}`)).q.length, 100);
    assert.equal(isFiltered(DEFAULT_QUERY), false);
    assert.equal(isFiltered({ ...DEFAULT_QUERY, q: "  " }), false);
    assert.equal(isFiltered({ ...DEFAULT_QUERY, status: ["low"] }), true);
  });
});
