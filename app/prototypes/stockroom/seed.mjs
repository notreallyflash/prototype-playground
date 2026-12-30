// @ts-check
// Deterministic demo data (plan §4): 6 categories, 60 products and 90 days
// of movements, dated relative to `today` so "this week" and "days left" stay
// realistic whenever the server starts, while every number is the same.
/** @import { Category, Movement, Product, Reason, SeedData } from "./types.mjs" */
import { CATALOGUE, CATEGORY_NAMES, DAY_MS, HISTORY_DAYS, SEED } from "./data.mjs";
import { mulberry32 } from "./prng.mjs";

/** Day (counted back from today) of the stocktake every product gets. */
const STOCKTAKE_DAYS_AGO = 30;
/** Low and out products get no deliveries for this many final days. */
const RUN_DOWN_DAYS = 10;

/** @param {number} n @param {number} width */
const pad = (n, width) => String(n).padStart(width, "0");

/**
 * @param {number} today  midnight in Kuwait, ms (startOfDay)
 * @returns {SeedData}
 */
export function generateSeed(today) {
  const rng = mulberry32(SEED);
  const created = new Date(today - (HISTORY_DAYS + 30) * DAY_MS).toISOString();

  /** @type {Category[]} */
  const categories = CATEGORY_NAMES.map((name, i) => ({ id: `c_${pad(i + 1, 2)}`, name, version: 1 }));

  /** @type {Product[]} */
  const products = [];
  /** @type {Array<Omit<Movement, "id"> & { order: number }>} */
  const drafts = [];

  CATALOGUE.forEach(([sku, name, category, unit, unitCost, reorderPoint, demand, plan], index) => {
    const id = `p_${pad(index + 1, 3)}`;
    products.push({ id, sku, name, categoryId: categories[category].id, unit, unitCost, reorderPoint, createdAt: created, version: 1 });

    const target = Math.max(2 * reorderPoint, Math.ceil(demand * 30));
    const packSize = demand >= 5 ? 10 : 1;
    const orderSize = Math.max(1, Math.round(demand * 2.5));
    const orderChance = Math.min(0.95, demand / orderSize);
    let level = 0;
    let sequence = 0;
    /**
     * @param {number} day  days before today (1 = yesterday)
     * @param {number} minutes  after midnight
     * @param {Reason} reason
     * @param {number} quantity
     * @param {{ note?: string, countedLevel?: number }} [extra]
     */
    const add = (day, minutes, reason, quantity, extra = {}) => {
      const type = reason === "delivery" || reason === "customer-return" ? "received" : reason === "order" || reason === "internal-use" ? "shipped" : "adjusted";
      const at = new Date(today - day * DAY_MS + minutes * 60_000 + index * 1000).toISOString();
      drafts.push({ productId: id, type, quantity, reason, at, order: index * 100_000 + sequence++, ...extra });
      level += quantity;
    };

    // Opening stock, the day history starts.
    add(HISTORY_DAYS, 8 * 60, "delivery", target, { note: "Opening stock" });

    for (let day = HISTORY_DAYS - 1; day >= 1; day--) {
      const runningDown = plan !== "ok" && day <= RUN_DOWN_DAYS;
      // Weekly delivery check, on this product's weekday.
      if (day % 7 === index % 7 && !runningDown && level <= reorderPoint + Math.ceil(14 * demand)) {
        const quantity = Math.ceil((target + Math.ceil(7 * demand) - level) / packSize) * packSize;
        if (quantity > 0) add(day, 8 * 60 + 30, "delivery", quantity, { note: `PO-${pad(4100 + ((index * 37 + day) % 900), 4)}` });
      }
      // A planned run-down: one large order leaves low products just under
      // their reorder point, and empties the ones that will be out.
      if (plan !== "ok" && day === RUN_DOWN_DAYS - 2) {
        const keep = plan === "out" ? 0 : Math.ceil(reorderPoint * 0.6 + 8 * demand);
        if (level > keep) add(day, 11 * 60, "order", keep - level, { note: "Large order" });
      }
      // Orders through the day.
      if (rng() < orderChance && level > 0) {
        const quantity = Math.min(level, Math.max(1, Math.round(orderSize * (0.6 + 0.8 * rng()))));
        add(day, 10 * 60 + Math.floor(rng() * 420), rng() < 0.15 ? "internal-use" : "order", -quantity);
      }
      // Now and then: returns, breakages, losses and finds.
      const roll = rng();
      if (roll < 0.003) add(day, 15 * 60, "customer-return", 1);
      else if (roll < 0.007 && level > 0) add(day, 16 * 60, "damaged", -1, { note: "Damaged in handling" });
      else if (roll < 0.009 && level > 0) add(day, 16 * 60 + 15, "lost", -1);
      else if (roll < 0.0105) add(day, 16 * 60 + 30, "found", 1);
      // Everyone counts on the same day.
      if (day === STOCKTAKE_DAYS_AGO) {
        const r = rng();
        const counted = Math.max(0, level + (r < 0.6 ? 0 : r < 0.75 ? -1 : r < 0.9 ? 1 : -2));
        add(day, 17 * 60 + 30, "stocktake", counted - level, { countedLevel: counted });
      }
    }
  });

  drafts.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.order - b.order));
  /** @type {Movement[]} */
  const movements = drafts.map((draft, i) => {
    const { order, ...m } = draft;
    void order;
    return { id: `m_${pad(i + 1, 6)}`, ...m };
  });
  return { categories, products, movements };
}
