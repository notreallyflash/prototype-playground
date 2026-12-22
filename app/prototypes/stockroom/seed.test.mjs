// Unit tests for the demo data (plan §4). npm run test:units
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { describe, test } from "node:test";
import { DAY_MS, SKU_PATTERN } from "./data.mjs";
import { generateSeed } from "./seed.mjs";
import { levelOf, viewOf } from "./stock.mjs";

const TODAY = Date.UTC(2026, 11, 22);
const hash = (data) => crypto.createHash("sha256").update(JSON.stringify(data)).digest("hex");

describe("seed data", () => {
  const seed = generateSeed(TODAY);
  const movementsOf = (id) => seed.movements.filter((m) => m.productId === id);

  test("is the same every time, and shifts with the day without changing shape", () => {
    assert.equal(hash(generateSeed(TODAY)), hash(seed));
    const tomorrow = generateSeed(TODAY + DAY_MS);
    assert.equal(tomorrow.movements.length, seed.movements.length);
    assert.deepEqual(tomorrow.movements.map((m) => m.quantity), seed.movements.map((m) => m.quantity));
    assert.equal(Date.parse(tomorrow.movements[0].at) - Date.parse(seed.movements[0].at), DAY_MS);
  });

  test("has 6 categories and 60 products with valid, unique SKUs and names", () => {
    assert.equal(seed.categories.length, 6);
    assert.equal(seed.products.length, 60);
    assert.equal(new Set(seed.products.map((p) => p.sku)).size, 60);
    assert.equal(new Set(seed.products.map((p) => p.name.toLowerCase())).size, 60);
    for (const p of seed.products) {
      assert.match(p.sku, SKU_PATTERN, p.sku);
      assert.ok(Number.isInteger(p.unitCost) && p.unitCost > 0, p.sku);
      assert.ok(seed.categories.some((c) => c.id === p.categoryId));
    }
  });

  test("never takes a level below zero, and every movement is in the past and well formed", () => {
    const ids = new Set();
    for (const p of seed.products) {
      let level = 0;
      for (const m of movementsOf(p.id)) {
        level += m.quantity;
        assert.ok(level >= 0, `${p.sku} at ${m.at}`);
      }
    }
    let previous = "";
    for (const m of seed.movements) {
      assert.ok(Date.parse(m.at) < TODAY, m.id);
      assert.ok(m.at >= previous, "sorted by time");
      previous = m.at;
      ids.add(m.id);
      if (m.type === "received") assert.ok(m.quantity > 0, m.id);
      if (m.type === "shipped") assert.ok(m.quantity < 0, m.id);
      if (m.type === "adjusted" && m.reason !== "stocktake") assert.notEqual(m.quantity, 0, m.id);
      if (m.reason === "stocktake") assert.ok(Number.isInteger(m.countedLevel), m.id);
    }
    assert.equal(ids.size, seed.movements.length, "unique ids");
  });

  test("gives the overview a realistic mix of statuses", () => {
    const now = TODAY + 9 * 3600_000;
    const views = seed.products.map((p) => viewOf(p, movementsOf(p.id), now));
    const count = (s) => views.filter((v) => v.status === s).length;
    assert.ok(count("low") >= 5 && count("low") <= 12, `low: ${count("low")}`);
    assert.ok(count("out") >= 2 && count("out") <= 5, `out: ${count("out")}`);
    assert.ok(count("in-stock") >= 40);
    assert.ok(views.filter((v) => v.dailyUsage === null).length < 10, "most products have usage");
    for (const p of seed.products) assert.equal(levelOf(movementsOf(p.id)), views.find((v) => v.id === p.id).level);
  });
});
