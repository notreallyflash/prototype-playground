// Unit tests for the stock rules (plan §3). npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DAY_MS, TIME_ZONE, UTC_OFFSET_MS } from "./data.mjs";
import { dailyUsage, daysLeft, levelOf, overviewOf, seriesOf, startOfDay, statusOf, suggestedReorder, viewOf } from "./stock.mjs";

const NOW = Date.UTC(2026, 11, 22, 9);
const ago = (days, hours = 0) => new Date(NOW - days * DAY_MS - hours * 3600_000).toISOString();
let n = 0;
const move = (quantity, reason, at) => ({
  id: `m_${++n}`,
  productId: "p_001",
  type: quantity > 0 && (reason === "delivery" || reason === "customer-return") ? "received" : reason === "order" || reason === "internal-use" ? "shipped" : "adjusted",
  quantity,
  reason,
  at,
});
const PRODUCT = { id: "p_001", sku: "PKG-BOX-S", name: "Box", categoryId: "c_01", unit: "each", unitCost: 48, reorderPoint: 10, createdAt: ago(100), version: 1 };

describe("level and usage", () => {
  test("the level is the sum of the movements", () => {
    assert.equal(levelOf([]), 0);
    assert.equal(levelOf([move(50, "delivery", ago(10)), move(-7, "order", ago(5)), move(-2, "damaged", ago(4)), move(1, "found", ago(3))]), 42);
  });

  test("usage counts only shipments in the last 30 days, per day", () => {
    const ms = [move(100, "delivery", ago(40)), move(-30, "order", ago(31)), move(-15, "order", ago(29)), move(-15, "internal-use", ago(1)), move(-9, "damaged", ago(2)), move(-3, "lost", ago(2))];
    assert.equal(dailyUsage(ms, NOW), 1);
    assert.equal(dailyUsage([move(100, "delivery", ago(1)), move(-5, "damaged", ago(1))], NOW), null, "write-offs aren't usage");
    assert.equal(dailyUsage([], NOW), null);
    assert.equal(dailyUsage([move(-30, "order", new Date(NOW + DAY_MS).toISOString())], NOW), null, "nothing from the future");
  });

  test("days left: floor of level / usage; 0 when empty; null without usage", () => {
    assert.equal(daysLeft(41, 2), 20);
    assert.equal(daysLeft(41, null), null);
    assert.equal(daysLeft(0, 3), 0);
    assert.equal(daysLeft(-2, null), 0);
  });
});

describe("status and suggestion", () => {
  test("status edges", () => {
    assert.equal(statusOf(0, 10, null), "out");
    assert.equal(statusOf(-1, 10, 5), "out");
    assert.equal(statusOf(10, 10, null), "low", "at the reorder point is low");
    assert.equal(statusOf(11, 10, null), "in-stock");
    assert.equal(statusOf(50, 10, 7), "low", "seven days left is low");
    assert.equal(statusOf(50, 10, 8), "in-stock");
    assert.equal(statusOf(1, 0, null), "in-stock");
  });

  test("a suggestion only when low or out: a month of usage, at least twice the reorder point", () => {
    assert.equal(suggestedReorder(50, 10, 2, "in-stock"), 0);
    assert.equal(suggestedReorder(8, 10, null, "low"), 12, "2 × 10 − 8");
    assert.equal(suggestedReorder(8, 10, 2, "low"), 52, "30 × 2 − 8");
    assert.equal(suggestedReorder(0, 0, 0.1, "out"), 3, "ceil(30 × 0.1)");
    assert.equal(suggestedReorder(-3, 5, null, "out"), 13);
  });

  test("a view puts it together, and values never go negative", () => {
    const ms = [move(30, "delivery", ago(20)), move(-15, "order", ago(10))];
    const view = viewOf(PRODUCT, ms, NOW);
    assert.deepEqual(
      { level: view.level, status: view.status, dailyUsage: view.dailyUsage, daysLeft: view.daysLeft, suggestedReorder: view.suggestedReorder, stockValue: view.stockValue, lastMovementAt: view.lastMovementAt },
      { level: 15, status: "in-stock", dailyUsage: 0.5, daysLeft: 30, suggestedReorder: 0, stockValue: 720, lastMovementAt: ms[1].at },
    );
    assert.equal(viewOf(PRODUCT, [], NOW).lastMovementAt, null);
    assert.equal(viewOf(PRODUCT, [move(-2, "correction", ago(1))], NOW).stockValue, 0);
  });
});

describe("series and overview", () => {
  test("30 daily points, the last being the level now", () => {
    const ms = [move(10, "delivery", ago(40)), move(5, "delivery", ago(20)), move(-3, "order", ago(0, 2))];
    const series = seriesOf(ms, NOW);
    assert.equal(series.length, 30);
    assert.equal(series[29], 12);
    assert.equal(series[0], 10);
    assert.equal(series[28], 15);
  });

  test("a day starts at midnight in Kuwait, all year", () => {
    const midnight = Date.UTC(2026, 11, 21, 21); // 22 Dec, 00:00 in Kuwait
    assert.equal(startOfDay(midnight), midnight);
    assert.equal(startOfDay(midnight - 1), midnight - DAY_MS);
    assert.equal(startOfDay(midnight + DAY_MS - 1), midnight);
    const clock = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    for (const month of [0, 3, 6, 9]) assert.equal(clock.format(Date.UTC(2026, month, 1) - UTC_OFFSET_MS), "00:00");
  });

  test("a movement either side of midnight in Kuwait counts on its own day", () => {
    const midnight = Date.UTC(2026, 11, 21, 21);
    const ms = [move(10, "delivery", new Date(midnight - 60_000).toISOString()), move(-3, "order", new Date(midnight).toISOString())];
    assert.deepEqual(seriesOf(ms, midnight + 3600_000).slice(-3), [0, 10, 7]);
  });

  test("overview: attention, value in pence and movements in the last 7 days", () => {
    const views = [
      { status: "in-stock", stockValue: 1000 },
      { status: "low", stockValue: 250 },
      { status: "out", stockValue: 0 },
    ];
    const ms = [move(1, "delivery", ago(8)), move(1, "delivery", ago(6)), move(-1, "order", ago(0, 1))];
    assert.deepEqual(overviewOf(views, ms, NOW), { attention: 2, stockValue: 1250, movementsThisWeek: 2 });
  });
});
