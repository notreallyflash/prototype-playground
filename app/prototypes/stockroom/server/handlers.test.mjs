// Unit tests for Stockroom's API handlers and store, in plain Node with an
// injected store and clock. npm run test:units
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { newRequestId } from "../request-id.mjs";
import { levelOf } from "../stock.mjs";
import * as api from "./handlers.mjs";
import { createStore, getStore, MAX_CATEGORIES, MAX_MOVEMENTS, MAX_PRODUCTS, MAX_REQUESTS } from "./store.mjs";

const { getProduct, listCategories, listProducts, resetDemo } = api;

const NOW = Date.UTC(2026, 11, 22, 9);
let store;
let seq = 0;
const rid = () => `req-${String(++seq).padStart(8, "0")}`;
/** A body as the page sends it: naming the data it is for, unless a test says otherwise. */
const sent = (body, extra) => (body && typeof body === "object" && !Array.isArray(body) ? { dataSetId: store.dataSetId, ...extra, ...body } : body);
const createProduct = (s, { body }, now) => api.createProduct(s, { body: sent(body, { requestId: rid() }) }, now);
const updateProduct = (s, { id, body }, now) => api.updateProduct(s, { id, body: sent(body, { requestId: rid() }) }, now);
const recordMovement = (s, { id, body }, now) => api.recordMovement(s, { id, body: sent(body) }, now);
const createCategory = (s, { body }) => api.createCategory(s, { body: sent(body, { requestId: rid() }) });
const updateCategory = (s, { id, body }) => api.updateCategory(s, { id, body: sent(body, { requestId: rid() }) });
beforeEach(() => {
  store = createStore(NOW);
});
const product = (id = "p_001") => getProduct(store, { id }, NOW).body.data.product;
const refused = (result, code) => assert.deepEqual([result.status, result.body.error?.code], [code === "demo_full" ? 503 : 409, code]);
const NEW = { sku: "tst-001", name: "  Test   widget ", categoryId: "c_01", unit: "each", unitCost: 235, reorderPoint: 5 };

describe("store", () => {
  test("running levels agree with the sum of movements; one store per process", () => {
    for (const [id, level] of store.levels) assert.equal(level, levelOf(store.byProduct.get(id)), id);
    assert.equal(getStore(NOW), getStore(NOW + 1000), "the same object on globalThis");
  });
});

describe("reads", () => {
  test("GET /products: 60 views, the categories and the overview; the query filters", () => {
    const { status, body } = listProducts(store, {}, NOW);
    assert.equal(status, 200);
    assert.equal(body.data.products.length, 60);
    assert.equal(body.data.categories.length, 6);
    assert.ok(body.data.overview.attention > 0 && body.data.overview.stockValue > 0 && body.data.overview.movementsThisWeek > 0);
    const low = listProducts(store, { params: new URLSearchParams("status=out") }, NOW).body.data.products;
    assert.ok(low.length > 0 && low.every((p) => p.status === "out"));
  });

  test("GET /products/{id}: 90 days of history newest first, a 30-point series, 404 when unknown", () => {
    const { status, body } = getProduct(store, { id: "p_001" }, NOW);
    assert.equal(status, 200);
    assert.equal(body.data.series.length, 30);
    assert.equal(body.data.series[29], body.data.product.level);
    const times = body.data.movements.map((m) => m.at);
    assert.deepEqual(times, [...times].sort().reverse());
    assert.equal(getProduct(store, { id: "p_999" }, NOW).status, 404);
  });

  test("GET /categories: sorted by name, with product counts", () => {
    const list = listCategories(store).body.data;
    assert.deepEqual(list.map((c) => c.name), ["Cleaning", "Kitchen", "Office", "Packaging", "Safety", "Tools"]);
    assert.equal(list.reduce((n, c) => n + c.productCount, 0), 60);
  });
});

describe("POST /products", () => {
  test("creates a product, cleaning its input; an opening level is its first movement", () => {
    const { status, body } = createProduct(store, { body: { ...NEW, openingLevel: 12 } }, NOW);
    assert.equal(status, 201);
    assert.equal(body.data.sku, "TST-001");
    assert.equal(body.data.name, "Test widget");
    assert.equal(body.data.level, 12);
    assert.equal(body.data.version, 1);
    const history = getProduct(store, { id: body.data.id }, NOW).body.data.movements;
    assert.deepEqual(history.map((m) => [m.type, m.reason, m.quantity, m.note]), [["received", "delivery", 12, "Opening stock"]]);
    assert.equal(createProduct(store, { body: { ...NEW, sku: "TST-002" } }, NOW).body.data.level, 0);
  });

  test("400 per field, unknown keys refused", () => {
    const cases = [
      [{ ...NEW, sku: "x" }, "sku"],
      [{ ...NEW, sku: "-ABC" }, "sku"],
      [{ ...NEW, name: "   " }, "name"],
      [{ ...NEW, name: "x".repeat(81) }, "name"],
      [{ ...NEW, categoryId: "" }, "categoryId"],
      [{ ...NEW, unit: "crate" }, "unit"],
      [{ ...NEW, unitCost: 2.35 }, "unitCost"],
      [{ ...NEW, unitCost: -1 }, "unitCost"],
      [{ ...NEW, unitCost: 10_000_001 }, "unitCost"],
      [{ ...NEW, reorderPoint: "5" }, "reorderPoint"],
      [{ ...NEW, openingLevel: -3 }, "openingLevel"],
      [{ ...NEW, level: 40 }, "level"],
    ];
    for (const [body, field] of cases) {
      const result = createProduct(store, { body }, NOW);
      assert.equal(result.status, 400, field);
      assert.equal(result.body.error.code, "validation_failed");
      assert.ok(result.body.error.fields[field], `${field}: ${JSON.stringify(result.body.error.fields)}`);
    }
    assert.equal(createProduct(store, { body: [] }, NOW).status, 400);
    assert.equal(createProduct(store, { body: null }, NOW).status, 400);
  });

  test("409 for a used SKU (naming its product), 404 for an unknown category", () => {
    const duplicate = createProduct(store, { body: { ...NEW, sku: "pkg-box-s" } }, NOW);
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error.code, "duplicate_sku");
    assert.equal(duplicate.body.error.fields.sku, "SKU is already used by Cardboard box, small.");
    assert.equal(createProduct(store, { body: { ...NEW, categoryId: "c_99" } }, NOW).body.error.code, "category_not_found");
  });
});

describe("PATCH /products/{id}", () => {
  test("edits with the current version; the version moves on", () => {
    const before = product();
    const { status, body } = updateProduct(store, { id: "p_001", body: { version: before.version, name: "Small box", reorderPoint: 70 } }, NOW);
    assert.equal(status, 200);
    assert.equal(body.data.name, "Small box");
    assert.equal(body.data.version, before.version + 1);
    assert.equal(body.data.level, before.level, "the level can't be edited");
  });

  test("409 with the current product when stale; 409 duplicate SKU; 400 for level or nothing; 404", () => {
    const stale = updateProduct(store, { id: "p_001", body: { version: 999, name: "x" } }, NOW);
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.code, "version_conflict");
    assert.equal(stale.body.error.current.id, "p_001");
    const version = product().version;
    assert.equal(updateProduct(store, { id: "p_001", body: { version, sku: "PKG-BOX-M" } }, NOW).body.error.code, "duplicate_sku");
    assert.equal(updateProduct(store, { id: "p_001", body: { version, sku: "pkg-box-s" } }, NOW).status, 200, "its own SKU is fine");
    assert.ok(updateProduct(store, { id: "p_001", body: { version: version + 1, level: 5 } }, NOW).body.error.fields.level);
    assert.ok(updateProduct(store, { id: "p_001", body: { version: version + 1 } }, NOW).body.error.fields.body);
    assert.equal(updateProduct(store, { id: "p_001", body: { name: "x" } }, NOW).status, 400, "version required");
    assert.equal(updateProduct(store, { id: "p_999", body: { version: 1, name: "x" } }, NOW).status, 404);
    assert.equal(updateProduct(store, { id: "p_001", body: { version: version + 1, categoryId: "c_99" } }, NOW).status, 404);
  });
});

describe("POST /products/{id}/movements", () => {
  test("received, shipped and adjusted change the level by their signed amount", () => {
    const start = product().level;
    const received = recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "received", reason: "delivery", quantity: 24, note: " PO-1 " } }, NOW);
    assert.equal(received.status, 201);
    assert.deepEqual([received.body.data.movement.quantity, received.body.data.movement.note, received.body.data.product.level], [24, "PO-1", start + 24]);
    const shipped = recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "shipped", reason: "order", quantity: 4 } }, NOW);
    assert.equal(shipped.body.data.movement.quantity, -4);
    const damaged = recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "adjusted", reason: "damaged", quantity: -2 } }, NOW);
    assert.equal(damaged.body.data.product.level, start + 18);
    assert.equal(damaged.body.data.product.version, product().version);
    assert.equal(getProduct(store, { id: "p_001" }, NOW).body.data.movements[0].id, damaged.body.data.movement.id, "newest first");
  });

  test("a stocktake records the difference from the counted level, even when it is 0", () => {
    const { level, version } = product();
    const counted = recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "adjusted", reason: "stocktake", countedLevel: level - 3, version } }, NOW);
    assert.equal(counted.status, 201);
    assert.deepEqual([counted.body.data.movement.quantity, counted.body.data.movement.countedLevel, counted.body.data.product.level], [-3, level - 3, level - 3]);
    const same = recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "adjusted", reason: "stocktake", countedLevel: level - 3, version: version + 1 } }, NOW);
    assert.equal(same.body.data.movement.quantity, 0);
  });

  test("409 when a stocktake's version is stale, with the level now", () => {
    const { level, version } = product();
    recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "received", reason: "delivery", quantity: 5 } }, NOW);
    const stale = recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "adjusted", reason: "stocktake", countedLevel: 17, version } }, NOW);
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.code, "version_conflict");
    assert.equal(stale.body.error.current.level, level + 5);
    assert.match(stale.body.error.message, new RegExp(`now ${level + 5}`));
  });

  test("409 when shipping or writing off more than is on hand", () => {
    const { level } = product();
    const tooMany = recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "shipped", reason: "order", quantity: level + 1 } }, NOW);
    assert.equal(tooMany.status, 409);
    assert.equal(tooMany.body.error.code, "insufficient_stock");
    assert.equal(tooMany.body.error.fields.quantity, `Only ${level} on hand.`);
    assert.equal(recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "adjusted", reason: "lost", quantity: -(level + 1) } }, NOW).status, 409);
    assert.equal(product().level, level, "nothing recorded");
  });

  test("a repeated request id returns the original movement instead of recording it twice", () => {
    const requestId = rid();
    const body = { requestId, type: "received", reason: "delivery", quantity: 6 };
    const first = recordMovement(store, { id: "p_001", body }, NOW);
    const again = recordMovement(store, { id: "p_001", body }, NOW);
    assert.equal(again.status, 200);
    assert.equal(again.body.data.movement.id, first.body.data.movement.id);
    assert.equal(again.body.data.product.level, first.body.data.product.level);
    assert.equal(recordMovement(store, { id: "p_002", body }, NOW).status, 400, "not reusable for another product");
    for (let i = 0; i < 600; i++) recordMovement(store, { id: "p_002", body: { requestId: rid(), type: "received", reason: "delivery", quantity: 1 } }, NOW);
    assert.equal(recordMovement(store, { id: "p_001", body }, NOW).body.data.replayed, true, "however many came since");
  });

  test("a repeated request id with different content is refused, with what was recorded", () => {
    const requestId = rid();
    const { level } = product();
    const body = { requestId, type: "received", reason: "delivery", quantity: 24 };
    const first = recordMovement(store, { id: "p_001", body }, NOW);
    for (const change of [{ note: "PO-4117" }, { quantity: 25 }, { type: "shipped", reason: "order" }]) {
      const edited = recordMovement(store, { id: "p_001", body: { ...body, ...change } }, NOW);
      assert.equal(edited.status, 409, JSON.stringify(change));
      assert.equal(edited.body.error.code, "already_recorded");
      assert.equal(edited.body.error.movement.id, first.body.data.movement.id);
      assert.equal(edited.body.error.current.level, level + 24);
    }
    assert.equal(product().level, level + 24, "recorded once");
  });

  test("a count retried after a lost answer is the same count, whichever version it now carries", () => {
    const { level, version } = product();
    const body = { requestId: rid(), type: "adjusted", reason: "stocktake", countedLevel: level - 3, version };
    assert.equal(recordMovement(store, { id: "p_001", body }, NOW).status, 201);
    for (const v of [version, version + 1]) {
      const again = recordMovement(store, { id: "p_001", body: { ...body, version: v } }, NOW);
      assert.deepEqual([again.status, again.body.data?.replayed], [200, true]);
    }
  });

  test("any level that can be reached can be counted", () => {
    for (let i = 0; i < 2; i++) recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "received", reason: "delivery", quantity: 100_000 } }, NOW);
    const { version } = product();
    const counted = recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "adjusted", reason: "stocktake", countedLevel: 150_000, version } }, NOW);
    assert.deepEqual([counted.status, counted.body.data?.product.level], [201, 150_000]);
  });

  test("400 for type and reason mismatches, bad amounts and unknown keys; 404", () => {
    const base = { requestId: rid(), type: "received", reason: "delivery", quantity: 1 };
    const cases = [
      [{ ...base, requestId: "x" }, "requestId"],
      [{ ...base, type: "moved" }, "type"],
      [{ ...base, reason: "order" }, "reason"],
      [{ ...base, quantity: 0 }, "quantity"],
      [{ ...base, quantity: -5 }, "quantity"],
      [{ ...base, quantity: 1.5 }, "quantity"],
      [{ ...base, quantity: 100_001 }, "quantity"],
      [{ ...base, type: "adjusted", reason: "damaged", quantity: 2 }, "quantity"],
      [{ ...base, type: "adjusted", reason: "found", quantity: -2 }, "quantity"],
      [{ ...base, type: "adjusted", reason: "correction", quantity: 0 }, "quantity"],
      [{ ...base, note: "x".repeat(201) }, "note"],
      [{ ...base, note: 5 }, "note"],
      [{ ...base, level: 4 }, "level"],
      [{ requestId: rid(), type: "adjusted", reason: "stocktake", countedLevel: 3 }, "version"],
      [{ requestId: rid(), type: "adjusted", reason: "stocktake", countedLevel: -1, version: 1 }, "countedLevel"],
      [{ requestId: rid(), type: "adjusted", reason: "stocktake", quantity: 3, countedLevel: 3, version: 1 }, "quantity"],
    ];
    for (const [body, field] of cases) {
      const result = recordMovement(store, { id: "p_001", body }, NOW);
      assert.equal(result.status, 400, JSON.stringify(body));
      assert.ok(result.body.error.fields[field], `${field}: ${JSON.stringify(result.body.error.fields)}`);
    }
    assert.equal(recordMovement(store, { id: "p_999", body: base }, NOW).status, 404);
  });

  test("503 once the demo holds 20,000 movements; reset brings back the seed", () => {
    while (store.movements.length < MAX_MOVEMENTS) store.movements.push(store.movements[0]);
    const full = recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "received", reason: "delivery", quantity: 1 } }, NOW);
    assert.equal(full.status, 503);
    assert.equal(full.body.error.code, "demo_full");
    const reset = resetDemo(store, { body: { dataSetId: store.dataSetId } }, NOW + 60_000);
    assert.equal(reset.status, 200);
    assert.equal(reset.body.data.resetAt, new Date(NOW + 60_000).toISOString());
    assert.ok(store.movements.length < 2000);
  });
});

describe("categories", () => {
  test("create, rename with its version, refuse duplicates whatever their case", () => {
    const created = createCategory(store, { body: { name: " Electrical " } });
    assert.equal(created.status, 201);
    assert.deepEqual([created.body.data.name, created.body.data.productCount], ["Electrical", 0]);
    assert.equal(createCategory(store, { body: { name: "electrical" } }).body.error.code, "duplicate_category");
    const id = created.body.data.id;
    const renamed = updateCategory(store, { id, body: { name: "Electrical and lighting", version: 1 } });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.body.data.version, 2);
    assert.equal(updateCategory(store, { id, body: { name: "x", version: 1 } }).body.error.code, "version_conflict");
    assert.equal(updateCategory(store, { id: "c_01", body: { name: "TOOLS", version: 1 } }).body.error.code, "duplicate_category");
    assert.equal(updateCategory(store, { id: "c_01", body: { name: "Packing", version: 1 } }).body.data.productCount, 10);
    assert.equal(updateCategory(store, { id: "c_99", body: { name: "x", version: 1 } }).status, 404);
    for (const body of [{ name: "" }, { name: "x".repeat(41) }, { name: "ok", extra: 1 }]) assert.equal(createCategory(store, { body }).status, 400);
    assert.equal(updateCategory(store, { id, body: { name: "x" } }).status, 400, "version required");
  });
});

describe("retrying a create or an edit whose answer was lost", () => {
  test("a product is added once; the same id for other content is refused", () => {
    const body = { ...NEW, requestId: rid(), openingLevel: 12 };
    const first = createProduct(store, { body }, NOW);
    const again = createProduct(store, { body }, NOW);
    assert.deepEqual([first.status, again.status, again.body.data?.id], [201, 200, first.body.data.id]);
    assert.equal(again.body.data.level, 12, "one opening movement");
    assert.equal(store.products.size, 61);
    const edited = createProduct(store, { body: { ...body, name: "Other" } }, NOW);
    assert.deepEqual([edited.status, edited.body.error.code], [409, "already_recorded"]);
    assert.match(edited.body.error.message, /Test widget was already added/);
    assert.equal(createProduct(store, { body: { ...NEW, sku: "TST-009", requestId: undefined } }, NOW).body.error.fields.requestId, "A request id is required.");
  });

  test("a category is added once; an id belongs to one kind of request", () => {
    const requestId = rid();
    const first = createCategory(store, { body: { name: "Garden", requestId } });
    const again = createCategory(store, { body: { name: "Garden", requestId } });
    assert.deepEqual([first.status, again.status, again.body.data?.id], [201, 200, first.body.data.id]);
    assert.equal(createCategory(store, { body: { name: "Yard", requestId } }).body.error.code, "already_recorded");
    assert.equal(createProduct(store, { body: { ...NEW, requestId } }, NOW).body.error.code, "already_recorded");
    assert.equal(recordMovement(store, { id: "p_001", body: { requestId, type: "received", reason: "delivery", quantity: 1 } }, NOW).status, 400);
  });

  test("an edit already in place isn't a conflict with itself, and isn't applied twice", () => {
    const { version } = product();
    const body = { version, name: "Small box", reorderPoint: 70 };
    updateProduct(store, { id: "p_001", body }, NOW);
    const again = updateProduct(store, { id: "p_001", body }, NOW);
    assert.deepEqual([again.status, again.body.data?.version, product().version], [200, version + 1, version + 1]);
    assert.equal(updateProduct(store, { id: "p_001", body: { ...body, name: "Other" } }, NOW).status, 409);
    const renamed = { name: "Packing", version: 1 };
    updateCategory(store, { id: "c_01", body: renamed });
    assert.equal(updateCategory(store, { id: "c_01", body: renamed }).status, 200);
  });

  test("products and categories have a limit too", () => {
    for (let i = 0; store.products.size < MAX_PRODUCTS; i++) store.products.set(`x${i}`, store.products.get("p_001"));
    assert.equal(createProduct(store, { body: NEW }, NOW).body.error.code, "demo_full");
    for (let i = 0; store.categories.size < MAX_CATEGORIES; i++) store.categories.set(`x${i}`, { id: `x${i}`, name: `x${i}`, version: 1 });
    assert.equal(createCategory(store, { body: { name: "Garden" } }).body.error.code, "demo_full");
  });
});

describe("a reset", () => {
  test("refuses every write made for the data before it, though ids and versions repeat", () => {
    const old = store.dataSetId;
    const mine = createProduct(store, { body: NEW }, NOW).body.data;
    resetDemo(store, { body: { dataSetId: old } }, NOW);
    assert.notEqual(store.dataSetId, old);
    assert.equal(listProducts(store, {}, NOW).body.data.dataSetId, store.dataSetId);
    assert.equal(getProduct(store, { id: "p_001" }, NOW).body.data.dataSetId, store.dataSetId);
    const theirs = createProduct(store, { body: { ...NEW, sku: "THEIRS", name: "Someone else's" } }, NOW).body.data;
    assert.deepEqual([theirs.id, theirs.version], [mine.id, mine.version], "the case under test: same id, same version");

    const movement = { requestId: rid(), type: "received", reason: "delivery", quantity: 50 };
    const writes = [
      recordMovement(store, { id: mine.id, body: { ...movement, dataSetId: old } }, NOW),
      recordMovement(store, { id: mine.id, body: { requestId: rid(), type: "adjusted", reason: "stocktake", countedLevel: 9, version: mine.version, dataSetId: old } }, NOW),
      updateProduct(store, { id: mine.id, body: { version: mine.version, name: "Mine", dataSetId: old } }, NOW),
      createProduct(store, { body: { ...NEW, dataSetId: old } }, NOW),
      createCategory(store, { body: { name: "Garden", dataSetId: old } }),
      updateCategory(store, { id: "c_01", body: { name: "Mine", version: 1, dataSetId: old } }),
    ];
    for (const { status, body } of writes) assert.deepEqual([status, body.error?.code], [409, "data_reset"]);
    const after = getProduct(store, { id: theirs.id }, NOW).body.data.product;
    assert.deepEqual([after.level, after.name, after.version], [0, "Someone else's", 1], "untouched");
    assert.deepEqual([store.products.size, store.categories.size], [61, 6]);
  });

  test("every write must say which data it is for", () => {
    const missing = { dataSetId: undefined };
    const writes = [
      recordMovement(store, { id: "p_001", body: { requestId: rid(), type: "received", reason: "delivery", quantity: 1, ...missing } }, NOW),
      updateProduct(store, { id: "p_001", body: { version: 1, name: "x", ...missing } }, NOW),
      createProduct(store, { body: { ...NEW, ...missing } }, NOW),
      createCategory(store, { body: { name: "Garden", ...missing } }),
      updateCategory(store, { id: "c_01", body: { name: "x", version: 1, ...missing } }),
    ];
    for (const { status, body } of writes) assert.ok(status === 400 && body.error.fields.dataSetId, JSON.stringify(body));
  });

  test("retried, or pressed for data already reset, doesn't wipe what was done since", () => {
    const old = store.dataSetId;
    assert.equal(resetDemo(store, { body: { dataSetId: old } }, NOW).body.data.reset, true);
    createProduct(store, { body: NEW }, NOW);
    assert.equal(resetDemo(store, { body: { dataSetId: old } }, NOW).body.data.reset, false);
    assert.equal(store.products.size, 61);
  });
});

describe("what counts as the same operation", () => {
  const count = (id, body) => recordMovement(store, { id, body: { type: "adjusted", reason: "stocktake", ...body } }, NOW);
  const refusedAsRecorded = (result, label) => assert.deepEqual([result.status, result.body.error?.code], [409, "already_recorded"], label);

  test("a count with another counted level is another count", () => {
    const { level, version } = product();
    const requestId = rid();
    const { length } = store.byProduct.get("p_001");
    count("p_001", { requestId, countedLevel: level - 3, version });
    refusedAsRecorded(count("p_001", { requestId, countedLevel: level - 4, version: version + 1 }));
    refusedAsRecorded(count("p_001", { requestId, countedLevel: level - 3, version: version + 1, note: "Shelf 2" }));
    assert.equal(product().level, level - 3, "the first count stands");
    assert.equal(store.byProduct.get("p_001").length, length + 1);
  });

  test("the reason counts, with everything else equal", () => {
    const requestId = rid();
    const { level } = product();
    const body = { requestId, type: "adjusted", reason: "damaged", quantity: -2 };
    recordMovement(store, { id: "p_001", body }, NOW);
    refusedAsRecorded(recordMovement(store, { id: "p_001", body: { ...body, reason: "lost" } }, NOW));
    assert.equal(product().level, level - 2);
  });

  test("a product is told apart by every field, not its name", () => {
    const body = { ...NEW, requestId: rid(), openingLevel: 12 };
    const first = createProduct(store, { body }, NOW).body.data;
    for (const change of [{ sku: "TST-002" }, { categoryId: "c_02" }, { unit: "box" }, { unitCost: 236 }, { reorderPoint: 6 }, { openingLevel: 13 }, { openingLevel: 0 }]) {
      refusedAsRecorded(createProduct(store, { body: { ...body, ...change } }, NOW), JSON.stringify(change));
    }
    assert.equal(store.products.size, 61);
    // Two products may share a name; an id and data set are what identify one.
    const twin = createProduct(store, { body: { ...NEW, sku: "TWIN-1" } }, NOW).body.data;
    assert.equal(twin.name, first.name);
    recordMovement(store, { id: twin.id, body: { requestId: rid(), type: "received", reason: "delivery", quantity: 5 } }, NOW);
    assert.deepEqual([product(first.id).level, product(twin.id).level], [12, 5]);
  });

  test("an id used for one kind of request is refused for another, even with equal content", () => {
    const requestId = rid();
    createCategory(store, { body: { name: "Garden", requestId } });
    store.requests.set(requestId, { ...store.requests.get(requestId), kind: "product" });
    refusedAsRecorded(createCategory(store, { body: { name: "Garden", requestId } }));
  });

  test("the same delivery again, with its own id, is recorded again", () => {
    const { level } = product();
    const body = { type: "received", reason: "delivery", quantity: 7 };
    const first = recordMovement(store, { id: "p_001", body: { ...body, requestId: rid() } }, NOW).body.data;
    const second = recordMovement(store, { id: "p_001", body: { ...body, requestId: rid() } }, NOW);
    assert.deepEqual([second.status, second.body.data.replayed], [201, undefined]);
    assert.notEqual(second.body.data.movement.id, first.movement.id);
    assert.equal(product().level, level + 14);
  });
});

describe("a retry is recognised before anything that would refuse it", () => {
  test("shipping all that was on hand", () => {
    const { level } = product();
    const body = { requestId: rid(), type: "shipped", reason: "order", quantity: level };
    assert.equal(recordMovement(store, { id: "p_001", body }, NOW).status, 201);
    const again = recordMovement(store, { id: "p_001", body }, NOW);
    assert.deepEqual([again.status, again.body.data?.replayed, product().level], [200, true, 0]);
    refused(recordMovement(store, { id: "p_001", body: { ...body, requestId: rid() } }, NOW), "insufficient_stock");
  });

  test("a full demo", () => {
    const movement = { requestId: rid(), type: "received", reason: "delivery", quantity: 1 };
    const added = { ...NEW, requestId: rid() };
    const garden = { name: "Garden", requestId: rid() };
    recordMovement(store, { id: "p_001", body: movement }, NOW);
    createProduct(store, { body: added }, NOW);
    createCategory(store, { body: garden });
    while (store.movements.length < MAX_MOVEMENTS) store.movements.push(store.movements[0]);
    for (let i = 0; store.products.size < MAX_PRODUCTS; i++) store.products.set(`x${i}`, store.products.get("p_001"));
    for (let i = 0; store.categories.size < MAX_CATEGORIES; i++) store.categories.set(`x${i}`, { id: `x${i}`, name: `x${i}`, version: 1 });
    const again = [recordMovement(store, { id: "p_001", body: movement }, NOW), createProduct(store, { body: added }, NOW), createCategory(store, { body: garden })];
    for (const { status, body } of again) assert.deepEqual([status, body.data?.replayed], [200, true], JSON.stringify(body));
    refused(recordMovement(store, { id: "p_001", body: { ...movement, requestId: rid() } }, NOW), "demo_full");
  });
});

describe("a request that replaces an unanswered one", () => {
  const delivery = (quantity, extra) => ({ requestId: rid(), type: "received", reason: "delivery", quantity, ...extra });
  const record = (body) => recordMovement(store, { id: "p_001", body }, NOW);

  test("is refused if the first was recorded, saying what was", () => {
    const { level } = product();
    const first = delivery(7);
    const { movement } = record(first).body.data;
    const second = record(delivery(8, { replaces: [first.requestId] }));
    refused(second, "already_recorded");
    assert.equal(second.body.error.movement.id, movement.id);
    assert.equal(product().level, level + 7);
  });

  test("is recorded if the first never arrived, which is then refused if it still does", () => {
    const { level } = product();
    const first = delivery(7);
    const second = delivery(8, { replaces: [first.requestId] });
    assert.equal(record(second).status, 201);
    refused(record(first), "replaced");
    assert.equal(record(second).body.data.replayed, true, "itself retried");
    const named = record({ ...first, replaces: [second.requestId] });
    refused(named, "already_recorded");
    assert.equal(named.body.error.movement.quantity, 8);
    assert.equal(product().level, level + 8);
  });

  test("refused because one of several was recorded, it says which, and the others never will be", () => {
    const { level } = product();
    const never = delivery(7);
    const saved = delivery(9, { replaces: [never.requestId] });
    assert.equal(record(saved).status, 201);
    const late = delivery(3); // named, but nothing has settled it yet
    const other = delivery(4, { replaces: [late.requestId, never.requestId, saved.requestId] });
    const answer = record(other);
    refused(answer, "already_recorded");
    assert.deepEqual(answer.body.error.recorded, [saved.requestId]);
    for (const body of [never, late, other]) assert.notEqual(record(body).status, 201);
    assert.equal(product().level, level + 9);
    const again = record({ ...saved, replaces: [late.requestId] });
    assert.deepEqual([again.status, again.body.data.recorded], [200, [saved.requestId]]);
  });

  test("and the same for products and categories", () => {
    const make = {
      product: (n, extra) => createProduct(store, { body: { ...NEW, sku: `TST-10${n}`, requestId: `request-p-${n}`, ...extra } }, NOW),
      category: (n, extra) => createCategory(store, { body: { name: `Bay ${n}`, requestId: `request-c-${n}`, ...extra } }),
    };
    for (const [kind, send] of Object.entries(make)) {
      const id = (n) => `request-${kind[0]}-${n}`;
      assert.equal(send(2).status, 201);
      const third = send(3, { replaces: [id(1), id(2)] });
      assert.deepEqual([third.body.error?.code, third.body.error?.recorded], ["already_recorded", [id(2)]], kind);
      refused(send(1), "replaced");
    }
  });

  test("two that were both recorded are both named, the one described first", () => {
    const first = delivery(7);
    const second = delivery(9);
    const { movement } = record(first).body.data;
    record(second);
    const { error } = record(delivery(4, { replaces: [first.requestId, second.requestId] })).body;
    assert.deepEqual([error.movement.id, error.recorded], [movement.id, [first.requestId, second.requestId]]);
  });

  test("a refused one leaves the first as it was", () => {
    const { level } = product();
    const first = delivery(7);
    refused(record({ requestId: rid(), type: "shipped", reason: "order", quantity: level + 1, replaces: [first.requestId] }), "insufficient_stock");
    assert.equal(record(first).status, 201);
  });

  test("the same goes for products and categories", () => {
    const product = { ...NEW, requestId: rid() };
    createProduct(store, { body: product }, NOW);
    refused(createProduct(store, { body: { ...NEW, sku: "TST-002", replaces: [product.requestId] } }, NOW), "already_recorded");
    const garden = { name: "Garden", requestId: rid() };
    assert.equal(createCategory(store, { body: { name: "Yard", replaces: [garden.requestId] } }).status, 201);
    refused(createCategory(store, { body: garden }), "replaced");
    const lost = { ...NEW, sku: "TST-003", requestId: rid() };
    assert.equal(createProduct(store, { body: { ...NEW, sku: "TST-004", replaces: [lost.requestId] } }, NOW).status, 201);
    refused(createProduct(store, { body: lost }, NOW), "replaced");
    assert.deepEqual([store.products.size, store.categories.size], [62, 7]);
  });

  test("400 for ids that aren't", () => {
    for (const replaces of ["req-00000001", [5], ["x"], Array.from({ length: 11 }, rid)]) assert.ok(record(delivery(1, { replaces })).body.error.fields.replaces, JSON.stringify(replaces));
  });
});

describe("a refused request", () => {
  const record = (body, id = "p_001") => recordMovement(store, { id, body }, NOW);
  const deliver = (quantity) => assert.equal(record({ requestId: rid(), type: "received", reason: "delivery", quantity }).status, 201);

  test("can't ship once there is stock again, however late a copy arrives", () => {
    const { level } = product();
    for (const body of [{ type: "shipped", reason: "order", quantity: level + 10 }, { type: "adjusted", reason: "lost", quantity: -(level + 10) }]) {
      const before = product().level;
      const first = { requestId: rid(), ...body, quantity: body.quantity < 0 ? -(before + 10) : before + 10 };
      refused(record(first), "insufficient_stock");
      deliver(20);
      refused(record(first), "refused");
      assert.equal(product().level, before + 20, "nothing shipped");
      // Meant again, it is a request of its own, and recorded once.
      const again = { ...first, requestId: rid() };
      assert.equal(record(again).status, 201);
      assert.equal(record(again).body.data.replayed, true);
      refused(record(first), "insufficient_stock");
      assert.equal(product().level, 10);
      deliver(level);
    }
  });

  test("a count refused for its version isn't taken by a copy that carries a later one", () => {
    const { level, version } = product();
    const count = { requestId: rid(), type: "adjusted", reason: "stocktake", countedLevel: 3 };
    deliver(5);
    refused(record({ ...count, version }), "version_conflict");
    refused(record({ ...count, version: version + 1 }), "refused");
    assert.equal(product().level, level + 5);
    assert.equal(record({ ...count, requestId: rid(), version: version + 1 }).body.data.product.level, 3);
  });

  test("a corrected entry goes under its own id; naming the refused one is harmless", () => {
    const { level } = product();
    const first = { requestId: rid(), type: "shipped", reason: "order", quantity: level + 10 };
    refused(record(first), "insufficient_stock");
    assert.equal(record({ ...first, requestId: rid(), quantity: 4, replaces: [first.requestId] }).status, 201);
    deliver(50);
    refused(record(first), "refused");
    assert.equal(product().level, level + 46);
  });

  test("products and categories: not once the SKU, the category or the name is free", () => {
    const taken = { ...NEW, sku: product().sku, requestId: rid() };
    refused(createProduct(store, { body: taken }, NOW), "duplicate_sku");
    updateProduct(store, { id: "p_001", body: { version: product().version, sku: "MOVED-1" } }, NOW);
    refused(createProduct(store, { body: taken }, NOW), "refused");
    const early = { ...NEW, categoryId: "c_07", requestId: rid() };
    assert.equal(createProduct(store, { body: early }, NOW).status, 404);
    const tools = { name: "Tools", requestId: rid() };
    refused(createCategory(store, { body: tools }), "duplicate_category");
    assert.equal(createCategory(store, { body: { name: "Garden" } }).body.data.id, "c_07");
    refused(createProduct(store, { body: early }, NOW), "refused");
    const { id, version } = listCategories(store).body.data.find((c) => c.name === "Tools");
    updateCategory(store, { id, body: { name: "Hardware", version } });
    refused(createCategory(store, { body: tools }), "refused");
    assert.deepEqual([store.products.size, store.categories.size], [60, 7]);
    assert.equal(createProduct(store, { body: { ...taken, requestId: rid() } }, NOW).status, 201);
  });

  test("ids are never forgotten to make room: once full, nothing more is recorded", () => {
    const { level } = product();
    const first = { requestId: rid(), type: "shipped", reason: "order", quantity: level + 10 };
    const saved = { requestId: rid(), type: "received", reason: "delivery", quantity: 20 };
    refused(record(first), "insufficient_stock");
    record(saved);
    for (let i = 0; store.requests.size < MAX_REQUESTS; i++) store.requests.set(`full-${i}`, { kind: "refused" });
    refused(record(first), "demo_full");
    refused(record({ ...saved, requestId: rid() }), "demo_full");
    refused(createProduct(store, { body: NEW }, NOW), "demo_full");
    refused(createCategory(store, { body: { name: "Garden" } }), "demo_full");
    assert.equal(record(saved).body.data.replayed, true, "a retry is still recognised");
    refused(record({ ...saved, requestId: rid(), replaces: [saved.requestId, rid()] }), "already_recorded");
    assert.equal(store.requests.size, MAX_REQUESTS, "and saying what was recorded remembers nothing more");
    assert.equal(product().level, level + 20);
    resetDemo(store, { body: { dataSetId: store.dataSetId } }, NOW);
    deliver(1);
  });
});

describe("edits and renames are saved once, or refused for good", () => {
  const edit = (body, id = "p_001") => updateProduct(store, { id, body }, NOW);
  const rename = (body, id = "c_01") => updateCategory(store, { id, body });
  const category = (id = "c_01") => listCategories(store).body.data.find((c) => c.id === id);

  test("every one needs an id", () => {
    assert.ok(edit({ version: 1, name: "x", requestId: undefined }).body.error.fields.requestId);
    assert.ok(rename({ version: 1, name: "x", requestId: undefined }).body.error.fields.requestId);
  });

  test("a SKU refused as taken isn't set by a late copy once it is free", () => {
    const { version, sku } = product();
    const taken = product("p_002").sku;
    const first = { requestId: rid(), version, sku: taken };
    refused(edit(first), "duplicate_sku");
    assert.equal(edit({ version: product("p_002").version, sku: "MOVED-2" }, "p_002").status, 200);
    refused(edit(first), "refused");
    assert.deepEqual([product().sku, product().version], [sku, version], "unchanged, and at the version the copy names");
    assert.equal(edit({ ...first, requestId: rid() }).body.data.sku, taken, "meant again, it is a request of its own");
    refused(edit(first), "refused");
  });

  test("a name refused as taken isn't given by a late copy once it is free", () => {
    const { version, name } = category();
    const tools = listCategories(store).body.data.find((c) => c.name === "Tools");
    const first = { requestId: rid(), version, name: "Tools" };
    refused(rename(first), "duplicate_category");
    assert.equal(rename({ version: tools.version, name: "Hardware" }, tools.id).status, 200);
    refused(rename(first), "refused");
    assert.deepEqual([category().name, category().version], [name, version]);
    assert.equal(rename({ ...first, requestId: rid() }).body.data.name, "Tools");
  });

  test("nor does a copy that carries a newer version, or one refused for a missing category", () => {
    const { version, name } = product();
    const stale = { requestId: rid(), version: version + 1, name: "Late" };
    refused(edit(stale), "version_conflict");
    edit({ version, reorderPoint: 7 });
    refused(edit(stale), "refused");
    assert.equal(product().name, name);
    const early = { requestId: rid(), version: version + 1, categoryId: "c_07" };
    assert.equal(edit(early).status, 404);
    assert.equal(createCategory(store, { body: { name: "Garden" } }).body.data.id, "c_07");
    refused(edit(early), "refused");
    assert.equal(product().categoryId, "c_01");
  });

  test("a saved one sent again changes nothing, even after someone changed it since", () => {
    const { version } = product();
    const first = { requestId: rid(), version, name: "Mine" };
    edit(first);
    assert.deepEqual([edit(first).body.data.replayed, product().version], [true, version + 1]);
    edit({ version: version + 1, name: "Theirs" });
    const again = edit(first);
    assert.deepEqual([again.status, again.body.data.replayed, again.body.data.name], [200, true, "Theirs"]);
    refused(edit({ ...first, name: "Other" }), "already_recorded");
    refused(edit(first, "p_002"), "already_recorded");
    const garden = { requestId: rid(), version: 1, name: "Garden" };
    rename(garden);
    rename({ version: 2, name: "Yard" });
    assert.deepEqual([rename(garden).body.data.name, category().version], ["Yard", 3]);
  });

  test("the ones it replaces are over, whether it is saved or refused", () => {
    const { version, name, sku } = product();
    const lost = { requestId: rid(), version, sku: "LOST-1" };
    refused(edit({ version, sku: product("p_002").sku, replaces: [lost.requestId] }), "duplicate_sku");
    refused(edit(lost), "replaced");
    const lostToo = { requestId: rid(), version, name: "Lost" };
    edit({ version, reorderPoint: 9, replaces: [lostToo.requestId] });
    refused(edit({ ...lostToo, version: version + 1 }), "replaced");
    assert.deepEqual([product().name, product().sku, product().reorderPoint], [name, sku, 9]);
    const garden = { requestId: rid(), version: 1, name: "Garden" };
    refused(rename({ version: 1, name: "tools", replaces: [garden.requestId] }), "duplicate_category");
    refused(rename(garden), "replaced");
    assert.equal(category().name, "Packaging");
  });

  test("one for something that doesn't exist yet isn't saved once it does", () => {
    const early = { requestId: rid(), version: 1, name: "Early" };
    const delivery = { requestId: rid(), type: "received", reason: "delivery", quantity: 5 };
    assert.deepEqual([edit(early, "p_061").status, recordMovement(store, { id: "p_061", body: delivery }, NOW).status], [404, 404]);
    assert.equal(createProduct(store, { body: NEW }, NOW).body.data.id, "p_061");
    refused(edit(early, "p_061"), "refused");
    refused(recordMovement(store, { id: "p_061", body: delivery }, NOW), "refused");
    assert.deepEqual([product("p_061").name, product("p_061").level], ["Test widget", 0]);
  });

  test("once no more ids can be remembered, none is taken", () => {
    const { version, name } = product();
    const saved = { requestId: rid(), version, reorderPoint: 9 };
    edit(saved);
    for (let i = 0; store.requests.size < MAX_REQUESTS; i++) store.requests.set(`full-${i}`, { kind: "refused" });
    refused(edit({ version: version + 1, name: "x" }), "demo_full");
    refused(rename({ version: 1, name: "x" }), "demo_full");
    assert.equal(edit(saved).body.data.replayed, true);
    assert.equal(product().name, name);
  });
});

describe("request ids and a reset", () => {
  test("ids from before it are refused with the old data set, and forgotten for the new one", () => {
    const movement = { requestId: rid(), type: "received", reason: "delivery", quantity: 7 };
    const added = { ...NEW, requestId: rid() };
    const garden = { name: "Garden", requestId: rid() };
    const old = store.dataSetId;
    const all = (dataSetId) => [recordMovement(store, { id: "p_001", body: { ...movement, dataSetId } }, NOW), createProduct(store, { body: { ...added, dataSetId } }, NOW), createCategory(store, { body: { ...garden, dataSetId } })];
    for (const { status } of all(old)) assert.equal(status, 201);
    assert.equal(store.requests.size, 3);
    resetDemo(store, { body: { dataSetId: old } }, NOW);
    const { level } = product();
    for (const late of all(old)) refused(late, "data_reset");
    assert.deepEqual([product().level, store.products.size, store.categories.size], [level, 60, 6], "nothing late got in");
    // An id means nothing to the new data: it neither replays nor blocks.
    for (const { status, body } of all(store.dataSetId)) assert.deepEqual([status, body.data?.replayed], [201, undefined]);
    assert.equal(product().level, level + 7);
  });

  test("a product that only the old data had is refused as reset, not as missing", () => {
    const old = store.dataSetId;
    const { id } = createProduct(store, { body: NEW }, NOW).body.data;
    resetDemo(store, { body: { dataSetId: old } }, NOW);
    refused(recordMovement(store, { id, body: { requestId: rid(), type: "received", reason: "delivery", quantity: 1, dataSetId: old } }, NOW), "data_reset");
    refused(updateProduct(store, { id, body: { version: 1, name: "x", dataSetId: old } }, NOW), "data_reset");
  });

  test("a reset that doesn't say which data it means wipes nothing", () => {
    createProduct(store, { body: NEW }, NOW);
    for (const body of [undefined, null, {}, [], { dataSetId: undefined }, { dataSetId: null }, { dataSetId: "" }, { dataSetId: [store.dataSetId] }, { datasetId: store.dataSetId }]) {
      assert.equal(resetDemo(store, { body }, NOW).status, 400, JSON.stringify(body));
    }
    assert.equal(store.products.size, 61);
  });
});

describe("request ids made without crypto.randomUUID", () => {
  test("are accepted, and a repeat replays the movement", () => {
    const requestId = newRequestId({ getRandomValues: (array) => crypto.getRandomValues(array) });
    const body = { requestId, type: "received", reason: "delivery", quantity: 5 };
    const before = product().level;
    assert.equal(recordMovement(store, { id: "p_001", body }, NOW).status, 201);
    const again = recordMovement(store, { id: "p_001", body }, NOW);
    assert.equal(again.status, 200);
    assert.equal(again.body.data.replayed, true);
    assert.equal(product().level, before + 5);
  });
});
