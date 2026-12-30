// Unit tests for the list's filters and sort (W5). npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { formatDayTime } from "./format.mjs";
import { applyQuery, ATTENTION_QUERY, knownCategory, DEFAULT_QUERY, isFiltered, parseQuery, queryToParams } from "./query.mjs";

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
    const at = (iso) => ({ lastMovementAt: iso });
    const nearMidnight = [p("p_1", "A", "A", at("2026-12-21T20:59:00.000Z")), p("p_2", "B", "B", at("2026-12-21T21:00:00.000Z"))];
    const recent = applyQuery(nearMidnight, { ...DEFAULT_QUERY, sort: "recent", dir: "desc" });
    assert.deepEqual(recent.map((x) => formatDayTime(x.lastMovementAt)), ["22 Dec, 00:00", "21 Dec, 23:59"], "in the order of the times shown");
    const again = ids({ sort: "level", dir: "asc" });
    assert.deepEqual(ids({ sort: "level", dir: "asc" }), again);
  });
});

describe("Review", () => {
  test("drops the search and category, and lists every low and out product, most urgent first", () => {
    const before = { ...DEFAULT_QUERY, q: "box", category: "c_01", sort: "value", dir: "asc" };
    const query = { ...before, ...ATTENTION_QUERY };
    assert.equal(query.q, "");
    assert.equal(query.category, null);
    assert.equal(queryToParams(query).toString(), "status=low%2Cout&sort=days");
    const stock = [
      p("p_1", "Unused, low", "A-1", { status: "low", daysLeft: null }),
      p("p_2", "Six days", "A-2", { status: "low", daysLeft: 6 }),
      p("p_3", "Healthy", "A-3", { daysLeft: 1 }),
      p("p_4", "Almost out", "A-4", { status: "low", level: 1, daysLeft: 0 }),
      p("p_5", "Two days", "A-5", { status: "low", daysLeft: 2, categoryId: "c_02" }),
      p("p_6", "Out", "A-6", { status: "out", level: 0, daysLeft: 0 }),
    ];
    assert.deepEqual(applyQuery(stock, query).map((x) => x.id), ["p_6", "p_4", "p_5", "p_2", "p_1"]);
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
