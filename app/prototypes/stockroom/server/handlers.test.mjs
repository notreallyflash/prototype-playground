// Unit tests for Stockroom's API handlers and store, in plain Node with an
// injected store and clock. npm run test:units
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { newRequestId } from "../request-id.mjs";
import { levelOf } from "../stock.mjs";
import {
  createCategory,
  createProduct,
  getProduct,
  listCategories,
  listProducts,
  recordMovement,
  resetDemo,
  updateCategory,
  updateProduct,
} from "./handlers.mjs";
import { createStore, getStore, MAX_MOVEMENTS, REMEMBERED_REQUESTS } from "./store.mjs";

const NOW = Date.UTC(2026, 11, 22, 9);
let store;
let seq = 0;
const rid = () => `req-${String(++seq).padStart(8, "0")}`;
beforeEach(() => {
  store = createStore(NOW);
});
const product = (id = "p_001") => getProduct(store, { id }, NOW).body.data.product;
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
    for (let i = 0; i < REMEMBERED_REQUESTS + 5; i++) recordMovement(store, { id: "p_002", body: { requestId: rid(), type: "received", reason: "delivery", quantity: 1 } }, NOW);
    assert.equal(store.requests.size, REMEMBERED_REQUESTS);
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
    const reset = resetDemo(store, {}, NOW + 60_000);
    assert.equal(reset.status, 200);
    assert.equal(reset.body.data.resetAt, new Date(NOW + 60_000).toISOString());
    assert.ok(store.movements.length < 2000);
    assert.equal(store.requests.size, 0);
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
