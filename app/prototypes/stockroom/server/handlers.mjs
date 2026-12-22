// @ts-check
// Every API operation as a pure function: (store, input, now) → { status, body }.
// All logic and status codes live here, so they are tested without Next.
/** @import { CategoryView, Movement, Product, ProductView } from "../types.mjs" */
/** @import { Store } from "./store.mjs" */
import { HISTORY_DAYS, DAY_MS } from "../data.mjs";
import { applyQuery, parseQuery } from "../query.mjs";
import { overviewOf, seriesOf, viewOf } from "../stock.mjs";
import { appendMovement, MAX_MOVEMENTS, nextId, rememberRequest, resetStore } from "./store.mjs";
import { validateCategory, validateMovement, validateNewProduct, validateProductEdit } from "./validate.mjs";

/** @typedef {{ status: number, body: unknown }} Result */

/** @param {number} status @param {unknown} data @returns {Result} */
const ok = (status, data) => ({ status, body: { data } });

/**
 * @param {number} status
 * @param {string} code
 * @param {string} message
 * @param {Record<string, unknown>} [extra]
 * @returns {Result}
 */
const fail = (status, code, message, extra = {}) => ({ status, body: { error: { code, message, ...extra } } });

/** @param {Record<string, string>} fields */
const invalid = (fields) => fail(400, "validation_failed", "Check the highlighted fields.", { fields });

const notFound = () => fail(404, "not_found", "That product doesn't exist. It may have been reset.");
const demoFull = () => fail(503, "demo_full", "Demo data is full; reset it to continue.");

/** @param {Store} store @param {Product} product @param {number} now */
const view = (store, product, now) => viewOf(product, store.byProduct.get(product.id) ?? [], now);

/** @param {string} a @param {string} b */
const sameText = (a, b) => a.localeCompare(b, "en-GB", { sensitivity: "base" }) === 0;

/**
 * GET /products: every product with its derived figures, the categories and the overview.
 * @param {Store} store
 * @param {{ params?: { get(name: string): string | null } }} input
 * @param {number} now
 * @returns {Result}
 */
export function listProducts(store, input, now) {
  const views = [...store.products.values()].map((p) => view(store, p, now));
  const query = parseQuery(input.params ?? new URLSearchParams());
  return ok(200, {
    products: applyQuery(views, query),
    categories: categoryViews(store),
    overview: overviewOf(views, store.movements, now),
    seededAt: store.seededAt,
  });
}

/**
 * GET /products/{id}: the product, its last 90 days of movements (newest first) and its 30-day series.
 * @param {Store} store
 * @param {{ id: string }} input
 * @param {number} now
 * @returns {Result}
 */
export function getProduct(store, { id }, now) {
  const product = store.products.get(id);
  if (!product) return notFound();
  const all = store.byProduct.get(id) ?? [];
  const since = now - HISTORY_DAYS * DAY_MS;
  const movements = all.filter((m) => Date.parse(m.at) > since).reverse();
  return ok(200, { product: view(store, product, now), movements, series: seriesOf(all, now) });
}

/**
 * @param {Store} store
 * @param {string} sku
 * @param {string} [except]  a product id to ignore (the one being edited)
 */
function skuOwner(store, sku, except) {
  for (const p of store.products.values()) if (p.id !== except && p.sku === sku) return p;
  return undefined;
}

/**
 * POST /products. An opening level becomes the product's first movement.
 * @param {Store} store
 * @param {{ body: unknown }} input
 * @param {number} now
 * @returns {Result}
 */
export function createProduct(store, { body }, now) {
  const checked = validateNewProduct(body);
  if (!checked.ok) return invalid(checked.fields);
  const { openingLevel, ...fields } = checked.value;
  if (!store.categories.has(fields.categoryId)) return fail(404, "category_not_found", "That category doesn't exist.", { fields: { categoryId: "Choose a category." } });
  const owner = skuOwner(store, fields.sku);
  if (owner) return fail(409, "duplicate_sku", "That SKU is already used.", { fields: { sku: `SKU is already used by ${owner.name}.` } });
  if (openingLevel > 0 && store.movements.length >= MAX_MOVEMENTS) return demoFull();
  const at = new Date(now).toISOString();
  /** @type {Product} */
  const product = { id: nextId(store, "product"), ...fields, createdAt: at, version: 1 };
  store.products.set(product.id, product);
  store.byProduct.set(product.id, []);
  store.levels.set(product.id, 0);
  if (openingLevel > 0) {
    appendMovement(store, { id: nextId(store, "movement"), productId: product.id, type: "received", quantity: openingLevel, reason: "delivery", note: "Opening stock", at });
  }
  return ok(201, view(store, product, now));
}

/**
 * PATCH /products/{id}. The level can't be edited: it only changes through movements.
 * @param {Store} store
 * @param {{ id: string, body: unknown }} input
 * @param {number} now
 * @returns {Result}
 */
export function updateProduct(store, { id, body }, now) {
  const product = store.products.get(id);
  if (!product) return notFound();
  const checked = validateProductEdit(body);
  if (!checked.ok) return invalid(checked.fields);
  const { version, ...changes } = checked.value;
  if (version !== product.version) {
    return fail(409, "version_conflict", "This product changed since you opened it.", { current: view(store, product, now) });
  }
  if (changes.categoryId !== undefined && !store.categories.has(changes.categoryId)) {
    return fail(404, "category_not_found", "That category doesn't exist.", { fields: { categoryId: "Choose a category." } });
  }
  if (changes.sku !== undefined) {
    const owner = skuOwner(store, changes.sku, id);
    if (owner) return fail(409, "duplicate_sku", "That SKU is already used.", { fields: { sku: `SKU is already used by ${owner.name}.` } });
  }
  const updated = { ...product, ...changes, version: product.version + 1 };
  store.products.set(id, updated);
  return ok(200, view(store, updated, now));
}

/**
 * POST /products/{id}/movements: received, shipped, adjusted, or a stocktake
 * ("counted 17"), which records the difference. A repeated requestId returns
 * the original movement (200) instead of recording it twice.
 * @param {Store} store
 * @param {{ id: string, body: unknown }} input
 * @param {number} now
 * @returns {Result}
 */
export function recordMovement(store, { id, body }, now) {
  const product = store.products.get(id);
  if (!product) return notFound();
  const checked = validateMovement(body);
  if (!checked.ok) return invalid(checked.fields);
  const input = checked.value;

  const earlier = store.requests.get(input.requestId);
  if (earlier) {
    if (earlier.productId !== id) return invalid({ requestId: "This request id was already used for another product." });
    const movement = (store.byProduct.get(id) ?? []).find((m) => m.id === earlier.movementId);
    if (movement) return ok(200, { movement, product: view(store, product, now), replayed: true });
  }

  if (input.version !== undefined && input.version !== product.version) {
    const current = view(store, product, now);
    return fail(409, "version_conflict", `Stock changed since you opened this: the level is now ${current.level}.`, { current });
  }
  const level = store.levels.get(id) ?? 0;
  const quantity = input.reason === "stocktake" ? /** @type {number} */ (input.countedLevel) - level : input.quantity;
  if (quantity < 0 && level + quantity < 0) {
    return fail(409, "insufficient_stock", `Only ${Math.max(0, level)} on hand.`, {
      level,
      fields: { quantity: `Only ${Math.max(0, level)} on hand.` },
    });
  }
  if (store.movements.length >= MAX_MOVEMENTS) return demoFull();

  /** @type {Movement} */
  const movement = { id: nextId(store, "movement"), productId: id, type: input.type, quantity, reason: input.reason, at: new Date(now).toISOString() };
  if (input.note) movement.note = input.note;
  if (input.reason === "stocktake") movement.countedLevel = input.countedLevel;
  appendMovement(store, movement);
  const updated = { ...product, version: product.version + 1 };
  store.products.set(id, updated);
  rememberRequest(store, input.requestId, { productId: id, movementId: movement.id });
  return ok(201, { movement, product: view(store, updated, now) });
}

/**
 * @param {Store} store
 * @returns {CategoryView[]}
 */
function categoryViews(store) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const p of store.products.values()) counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
  return [...store.categories.values()]
    .map((c) => ({ ...c, productCount: counts.get(c.id) ?? 0 }))
    .sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
}

/** GET /categories @param {Store} store @returns {Result} */
export function listCategories(store) {
  return ok(200, categoryViews(store));
}

/**
 * @param {Store} store
 * @param {string} name
 * @param {string} [except]
 */
const categoryNamed = (store, name, except) => [...store.categories.values()].find((c) => c.id !== except && sameText(c.name, name));

/**
 * POST /categories
 * @param {Store} store
 * @param {{ body: unknown }} input
 * @returns {Result}
 */
export function createCategory(store, { body }) {
  const checked = validateCategory(body, { edit: false });
  if (!checked.ok) return invalid(checked.fields);
  if (categoryNamed(store, checked.value.name)) return fail(409, "duplicate_category", "That category already exists.", { fields: { name: "A category with this name already exists." } });
  const category = { id: nextId(store, "category"), name: checked.value.name, version: 1 };
  store.categories.set(category.id, category);
  return ok(201, { ...category, productCount: 0 });
}

/**
 * PATCH /categories/{id}: rename.
 * @param {Store} store
 * @param {{ id: string, body: unknown }} input
 * @returns {Result}
 */
export function updateCategory(store, { id, body }) {
  const category = store.categories.get(id);
  if (!category) return fail(404, "not_found", "That category doesn't exist. It may have been reset.");
  const checked = validateCategory(body, { edit: true });
  if (!checked.ok) return invalid(checked.fields);
  const current = categoryViews(store).find((c) => c.id === id);
  if (checked.value.version !== category.version) return fail(409, "version_conflict", "This category changed since you opened it.", { current });
  if (categoryNamed(store, checked.value.name, id)) return fail(409, "duplicate_category", "That category already exists.", { fields: { name: "A category with this name already exists." } });
  const updated = { ...category, name: checked.value.name, version: category.version + 1 };
  store.categories.set(id, updated);
  return ok(200, { ...updated, productCount: current?.productCount ?? 0 });
}

/**
 * POST /reset: back to the demo data.
 * @param {Store} store
 * @param {unknown} _input
 * @param {number} now
 * @returns {Result}
 */
export function resetDemo(store, _input, now) {
  resetStore(store, now);
  return ok(200, { resetAt: store.seededAt });
}

/** Kept for the client's types: what GET /products returns. */
/** @typedef {{ products: ProductView[], categories: CategoryView[], overview: import("../types.mjs").Overview, seededAt: string }} ProductList */
