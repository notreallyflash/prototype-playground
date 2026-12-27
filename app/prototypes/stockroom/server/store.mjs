// @ts-check
// The shared demo data (D-20): one store per server process, in memory,
// seeded on first use. Everything here is synchronous, so there are no races
// within one Node process. Imported only through server/index.ts (which is
// "server-only") and by tests.
/** @import { Category, Movement, Product } from "../types.mjs" */
import { generateSeed } from "../seed.mjs";
import { startOfDay } from "../stock.mjs";

/** Writes are refused past this many movements, so memory stays bounded. */
export const MAX_MOVEMENTS = 20_000;
/** The same for the catalogue. */
export const MAX_PRODUCTS = 1_000;
export const MAX_CATEGORIES = 100;
/** And for remembered request ids. Forgetting one could let a refused request in late. */
export const MAX_REQUESTS = 100_000;

/**
 * What a request id was used for: what it recorded (for an edit or a rename,
 * resultId is the product or category it changed); "replaced" when a later
 * request took its place; or "refused" when the user was told no. The last two
 * can never record anything, however late another copy arrives. Every id is
 * remembered until the data is reset, so a retry is recognised however late it
 * comes; the limits above bound how many there can be.
 * @typedef {{ kind: "movement" | "product" | "category" | "edit" | "rename", productId?: string, resultId: string, content: string }} RecordedRequest
 * @typedef {RecordedRequest | { kind: "replaced" | "refused" }} RequestEntry
 */

/**
 * @typedef {{
 *   categories: Map<string, Category>,
 *   products: Map<string, Product>,
 *   movements: Movement[],
 *   byProduct: Map<string, Movement[]>,
 *   levels: Map<string, number>,
 *   requests: Map<string, RequestEntry>,
 *   counters: { product: number, category: number, movement: number },
 *   seededAt: string,
 *   dataSetId: string,
 * }} Store
 */

const KEY = Symbol.for("trail.stockroom.store");

/**
 * The process's store. On globalThis because Next bundles each route
 * separately: a module variable would give every route its own copy.
 * @param {number} now
 * @returns {Store}
 */
export function getStore(now = Date.now()) {
  const holder = /** @type {Record<symbol, Store | undefined>} */ (/** @type {unknown} */ (globalThis));
  return (holder[KEY] ??= createStore(now));
}

/**
 * @param {number} now
 * @returns {Store}
 */
export function createStore(now) {
  /** @type {Store} */
  const store = {
    categories: new Map(),
    products: new Map(),
    movements: [],
    byProduct: new Map(),
    levels: new Map(),
    requests: new Map(),
    counters: { product: 0, category: 0, movement: 0 },
    seededAt: "",
    dataSetId: "",
  };
  resetStore(store, now);
  return store;
}

/**
 * Back to the seed, dated from today. Product ids and versions start again, so
 * the data gets a new id of its own: a write made for the old data is refused
 * instead of landing on whatever now has the same product id.
 * @param {Store} store
 * @param {number} now
 */
export function resetStore(store, now) {
  const seed = generateSeed(startOfDay(now));
  store.categories = new Map(seed.categories.map((c) => [c.id, { ...c }]));
  store.products = new Map(seed.products.map((p) => [p.id, { ...p }]));
  store.movements = [];
  store.byProduct = new Map(seed.products.map((p) => [p.id, []]));
  store.levels = new Map(seed.products.map((p) => [p.id, 0]));
  store.requests = new Map();
  store.counters = { product: seed.products.length, category: seed.categories.length, movement: 0 };
  for (const m of seed.movements) appendMovement(store, m);
  store.counters.movement = seed.movements.length;
  store.seededAt = new Date(now).toISOString();
  store.dataSetId = globalThis.crypto.randomUUID();
}

/**
 * Appends a movement and keeps the running level. The only way a level changes.
 * @param {Store} store
 * @param {Movement} movement
 */
export function appendMovement(store, movement) {
  store.movements.push(movement);
  store.byProduct.get(movement.productId)?.push(movement);
  store.levels.set(movement.productId, (store.levels.get(movement.productId) ?? 0) + movement.quantity);
}

/** @param {"product" | "category" | "movement"} kind @param {Store} store */
export function nextId(store, kind) {
  const n = ++store.counters[kind];
  if (kind === "product") return `p_${String(n).padStart(3, "0")}`;
  if (kind === "category") return `c_${String(n).padStart(2, "0")}`;
  return `m_${String(n).padStart(6, "0")}`;
}
