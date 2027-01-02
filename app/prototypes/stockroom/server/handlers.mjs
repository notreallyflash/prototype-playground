// @ts-check
// Every API operation as a pure function: (store, input, now) → { status, body }.
// All logic and status codes live here, so they are tested without Next.
/** @import { CategoryView, Movement, Product, ProductView } from "../types.mjs" */
/** @import { RecordedRequest, RequestEntry, Store } from "./store.mjs" */
import { region } from "../../../../lib/region.mjs";
import { HISTORY_DAYS, DAY_MS } from "../data.mjs";
import { applyQuery, parseQuery } from "../query.mjs";
import { overviewOf, seriesOf, viewOf } from "../stock.mjs";
import { appendMovement, MAX_CATEGORIES, MAX_MOVEMENTS, MAX_PRODUCTS, MAX_REQUESTS, nextId, resetStore } from "./store.mjs";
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

/** Only a page from before this rule leaves it out. */
const noDataSet = () => fail(400, "validation_failed", "This page is out of date. Reload it, then try again.", { fields: { dataSetId: "Say which data this is for: send the dataSetId you were given." } });

/**
 * Every write names the data it was made for. After a reset (or a restart)
 * product ids and versions are used again, so without this a change typed for
 * one product could be recorded on another.
 * @param {Store} store
 * @param {unknown} body
 * @returns {{ ok: true, body: unknown } | { ok: false, result: Result }}
 */
function forThisData(store, body) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { ok: true, body };
  const { dataSetId, ...rest } = /** @type {Record<string, unknown>} */ (body);
  if (typeof dataSetId !== "string" || dataSetId === "") return { ok: false, result: noDataSet() };
  if (dataSetId !== store.dataSetId) return { ok: false, result: fail(409, "data_reset", "The demo data was reset, so this wasn't saved.") };
  return { ok: true, body: rest };
}

/**
 * What is already known about a request. "same" is a
 * retry of something recorded. "recorded" means it must not be: its id was used
 * for other content, or a request it replaces turns out to have been recorded.
 * "replaced" is an original arriving after the request that took its place, and
 * "refused" another copy of one that was turned down.
 * @param {Store} store
 * @param {{ requestId: string, replaces: readonly string[] }} request
 * @param {RecordedRequest["kind"]} kind
 * @param {unknown} content
 * @returns {{ seen: "no" | "replaced" | "refused" } | { seen: "same" | "recorded", entry: RecordedRequest, recorded: string[] }}
 *   recorded: every id in the request that was recorded, the entry's first
 */
function earlierUse(store, { requestId, replaces }, kind, content) {
  const own = store.requests.get(requestId);
  const recorded = [...new Set([requestId, ...replaces])].filter((id) => {
    const entry = store.requests.get(id);
    return entry !== undefined && isRecorded(entry);
  });
  const entry = store.requests.get(recorded[0]);
  if (entry && isRecorded(entry)) {
    // The answer says the others weren't recorded, so from now on they can't be.
    // At the limit nothing new is taken anyway, and the memory stays bounded.
    if (store.requests.size < MAX_REQUESTS) retire(store, [requestId, ...replaces]);
    return { seen: entry === own && own.kind === kind && own.content === JSON.stringify(content) ? "same" : "recorded", entry, recorded };
  }
  return { seen: own && !isRecorded(own) ? own.kind : "no" };
}

/** @param {RequestEntry} entry @returns {entry is RecordedRequest} */
const isRecorded = (entry) => entry.kind !== "replaced" && entry.kind !== "refused";

/**
 * Remembers what a request recorded, and that the ones it replaced never may.
 * @param {Store} store
 * @param {{ requestId: string, replaces: readonly string[] }} request
 * @param {RecordedRequest} entry
 */
function remember(store, { requestId, replaces }, entry) {
  store.requests.set(requestId, entry);
  retire(store, replaces);
}

/** From now on these can't be saved, unless they already were. @param {Store} store @param {readonly string[]} ids */
function retire(store, ids) {
  for (const id of ids) if (!store.requests.has(id)) store.requests.set(id, { kind: "replaced" });
}

/**
 * Refuses an edit or a rename for good. The earlier ones it replaces are over as
 * well: unlike a delivery, an edit the user has since changed is never wanted.
 * @param {Store} store
 * @param {{ requestId: string, replaces: readonly string[] }} request
 * @param {Result} result
 */
function refuseEdit(store, request, result) {
  retire(store, request.replaces);
  return refuse(store, request, result);
}

/**
 * Refuses a request for good: its id is remembered, so another copy still on
 * its way can't be recorded once the stock (or whatever stood in the way)
 * changes. Trying again is a new request, with an id of its own.
 * @param {Store} store
 * @param {{ requestId: string }} request
 * @param {Result} result
 * @returns {Result}
 */
function refuse(store, { requestId }, result) {
  store.requests.set(requestId, { kind: "refused" });
  return result;
}

/**
 * What is already known about an edit or a rename. "same" is another copy of one
 * that was saved; "other" means its id was used for something else.
 * @param {Store} store
 * @param {string} requestId
 * @param {"edit" | "rename"} kind
 * @param {string} target  the product or category
 * @param {unknown} content
 * @returns {"no" | "same" | "other" | "replaced" | "refused"}
 */
function earlierEdit(store, requestId, kind, target, content) {
  const own = store.requests.get(requestId);
  if (!own) return "no";
  if (!isRecorded(own)) return own.kind === "refused" ? "refused" : "replaced";
  return own.kind === kind && own.resultId === target && own.content === JSON.stringify(content) ? "same" : "other";
}

/** @param {string} what @param {{ recorded: string[] } & Record<string, unknown>} extra */
const alreadyRecorded = (what, extra) => fail(409, "already_recorded", `${what}.`, extra);
const replacedSince = () => fail(409, "replaced", "A later entry took the place of this one, so it wasn't saved.");
const refusedBefore = () => fail(409, "refused", "This was refused the first time, so it wasn't saved. Send it again to save it now.");

/** @param {string} a @param {string} b */
const sameText = (a, b) => a.localeCompare(b, region.config.locale, { sensitivity: "base" }) === 0;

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
    dataSetId: store.dataSetId,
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
  return ok(200, { product: view(store, product, now), movements, series: seriesOf(all, now), dataSetId: store.dataSetId });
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
 * POST /products. An opening level becomes the product's first movement. A
 * repeated requestId returns the product already created (200).
 * @param {Store} store
 * @param {{ body: unknown }} input
 * @param {number} now
 * @returns {Result}
 */
export function createProduct(store, { body }, now) {
  const data = forThisData(store, body);
  if (!data.ok) return data.result;
  const checked = validateNewProduct(data.body);
  if (!checked.ok) return invalid(checked.fields);
  const { openingLevel, requestId, replaces, ...fields } = checked.value;
  const request = { requestId, replaces };
  const content = { ...fields, openingLevel };
  const earlier = earlierUse(store, request, "product", content);
  if (earlier.seen === "replaced") return replacedSince();
  if (earlier.seen === "same" || earlier.seen === "recorded") {
    const made = earlier.entry.kind === "product" ? store.products.get(earlier.entry.resultId) : undefined;
    if (earlier.seen === "same" && made) return ok(200, { ...view(store, made, now), replayed: true, recorded: earlier.recorded });
    return alreadyRecorded(`${made?.name ?? "This"} was already added`, { recorded: earlier.recorded });
  }
  if (store.requests.size >= MAX_REQUESTS) return demoFull();
  if (!store.categories.has(fields.categoryId)) return refuse(store, request, fail(404, "category_not_found", "That category doesn't exist.", { fields: { categoryId: "Choose a category." } }));
  const owner = skuOwner(store, fields.sku);
  if (owner) return refuse(store, request, fail(409, "duplicate_sku", "That SKU is already used.", { fields: { sku: `SKU is already used by ${owner.name}.` } }));
  if (store.products.size >= MAX_PRODUCTS || (openingLevel > 0 && store.movements.length >= MAX_MOVEMENTS)) return refuse(store, request, demoFull());
  if (earlier.seen === "refused") return refusedBefore();
  const at = new Date(now).toISOString();
  /** @type {Product} */
  const product = { id: nextId(store, "product"), ...fields, createdAt: at, version: 1 };
  store.products.set(product.id, product);
  store.byProduct.set(product.id, []);
  store.levels.set(product.id, 0);
  if (openingLevel > 0) {
    appendMovement(store, { id: nextId(store, "movement"), productId: product.id, type: "received", quantity: openingLevel, reason: "delivery", note: "Opening stock", at });
  }
  remember(store, request, { kind: "product", resultId: product.id, content: JSON.stringify(content) });
  return ok(201, view(store, product, now));
}

/**
 * PATCH /products/{id}. The level can't be edited: it only changes through
 * movements. A repeated requestId is answered with the product as it is now and
 * changes nothing. An edit whose values are already in place succeeds whatever
 * its version.
 * @param {Store} store
 * @param {{ id: string, body: unknown }} input
 * @param {number} now
 * @returns {Result}
 */
export function updateProduct(store, { id, body }, now) {
  const data = forThisData(store, body);
  if (!data.ok) return data.result;
  const checked = validateProductEdit(data.body);
  if (!checked.ok) return invalid(checked.fields);
  const { version, requestId, replaces, ...changes } = checked.value;
  const request = { requestId, replaces };
  const product = store.products.get(id);
  const earlier = earlierEdit(store, requestId, "edit", id, changes);
  if (earlier === "same" && product) return ok(200, { ...view(store, product, now), replayed: true });
  if (earlier === "other") return alreadyRecorded("Your earlier change was saved", { recorded: [requestId] });
  if (earlier === "replaced") return replacedSince();
  if (store.requests.size >= MAX_REQUESTS) return demoFull();
  if (!product) return refuseEdit(store, request, notFound());
  const existing = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (product));
  const inPlace = version !== product.version && Object.entries(changes).every(([key, value]) => existing[key] === value);
  if (version !== product.version && !inPlace) {
    return refuseEdit(store, request, fail(409, "version_conflict", "This product changed since you opened it.", { current: view(store, product, now) }));
  }
  if (changes.categoryId !== undefined && !store.categories.has(changes.categoryId)) {
    return refuseEdit(store, request, fail(404, "category_not_found", "That category doesn't exist.", { fields: { categoryId: "Choose a category." } }));
  }
  if (changes.sku !== undefined) {
    const owner = skuOwner(store, changes.sku, id);
    if (owner) return refuseEdit(store, request, fail(409, "duplicate_sku", "That SKU is already used.", { fields: { sku: `SKU is already used by ${owner.name}.` } }));
  }
  if (earlier === "refused") return refuseEdit(store, request, refusedBefore());
  const updated = inPlace ? product : { ...product, ...changes, version: product.version + 1 };
  store.products.set(id, updated);
  remember(store, request, { kind: "edit", resultId: id, content: JSON.stringify(changes) });
  return ok(200, view(store, updated, now));
}

/**
 * POST /products/{id}/movements: received, shipped, adjusted, or a stocktake
 * ("counted 17"), which records the difference. A repeated requestId returns
 * the original movement (200) instead of recording it twice; one repeated with
 * different content is refused (409 already_recorded, with the original).
 * @param {Store} store
 * @param {{ id: string, body: unknown }} input
 * @param {number} now
 * @returns {Result}
 */
export function recordMovement(store, { id, body }, now) {
  const data = forThisData(store, body);
  if (!data.ok) return data.result;
  const checked = validateMovement(data.body);
  if (!checked.ok) return invalid(checked.fields);
  const input = checked.value;
  const product = store.products.get(id);
  if (!product) return store.requests.has(input.requestId) || store.requests.size >= MAX_REQUESTS ? notFound() : refuse(store, input, notFound());

  // The version isn't part of what was meant: a count retried after Review is the same count.
  const { requestId, replaces, version: _version, ...content } = input;
  void _version;
  const request = { requestId, replaces };
  const earlier = earlierUse(store, request, "movement", content);
  if (earlier.seen === "replaced") return replacedSince();
  if (earlier.seen === "same" || earlier.seen === "recorded") {
    const { entry, recorded } = earlier;
    if (entry.kind !== "movement" || entry.productId !== id) return invalid({ requestId: "This request id was already used for something else." });
    const movement = (store.byProduct.get(id) ?? []).find((m) => m.id === entry.resultId);
    const current = view(store, product, now);
    if (earlier.seen === "same") return ok(200, { movement, product: current, replayed: true, recorded });
    return alreadyRecorded("Your earlier entry was recorded", { movement, current, recorded });
  }

  if (store.requests.size >= MAX_REQUESTS) return demoFull();
  if (input.version !== undefined && input.version !== product.version) {
    const current = view(store, product, now);
    return refuse(store, request, fail(409, "version_conflict", `Stock changed since you opened this: the level is now ${current.level}.`, { current }));
  }
  const level = store.levels.get(id) ?? 0;
  const quantity = input.reason === "stocktake" ? /** @type {number} */ (input.countedLevel) - level : input.quantity;
  if (quantity < 0 && level + quantity < 0) {
    const message = `Only ${Math.max(0, level)} on hand.`;
    return refuse(store, request, fail(409, "insufficient_stock", message, { level, fields: { quantity: message } }));
  }
  if (store.movements.length >= MAX_MOVEMENTS) return refuse(store, request, demoFull());
  if (earlier.seen === "refused") return refusedBefore();

  /** @type {Movement} */
  const movement = { id: nextId(store, "movement"), productId: id, type: input.type, quantity, reason: input.reason, at: new Date(now).toISOString() };
  if (input.note) movement.note = input.note;
  if (input.reason === "stocktake") movement.countedLevel = input.countedLevel;
  appendMovement(store, movement);
  const updated = { ...product, version: product.version + 1 };
  store.products.set(id, updated);
  remember(store, request, { kind: "movement", productId: id, resultId: movement.id, content: JSON.stringify(content) });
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
    .sort((a, b) => a.name.localeCompare(b.name, region.config.locale));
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
 * POST /categories. A repeated requestId returns the category already created (200).
 * @param {Store} store
 * @param {{ body: unknown }} input
 * @returns {Result}
 */
export function createCategory(store, { body }) {
  const data = forThisData(store, body);
  if (!data.ok) return data.result;
  const checked = validateCategory(data.body, { edit: false });
  if (!checked.ok) return invalid(checked.fields);
  const { name, requestId, replaces } = checked.value;
  const request = { requestId, replaces };
  const earlier = earlierUse(store, request, "category", { name });
  if (earlier.seen === "replaced") return replacedSince();
  if (earlier.seen === "same" || earlier.seen === "recorded") {
    const { entry, recorded } = earlier;
    const made = entry.kind === "category" ? categoryViews(store).find((c) => c.id === entry.resultId) : undefined;
    if (earlier.seen === "same" && made) return ok(200, { ...made, replayed: true, recorded });
    return alreadyRecorded(`${made?.name ?? "This"} was already added`, { recorded });
  }
  if (store.requests.size >= MAX_REQUESTS) return demoFull();
  if (categoryNamed(store, name)) return refuse(store, request, fail(409, "duplicate_category", "That category already exists.", { fields: { name: "A category with this name already exists." } }));
  if (store.categories.size >= MAX_CATEGORIES) return refuse(store, request, demoFull());
  if (earlier.seen === "refused") return refusedBefore();
  const category = { id: nextId(store, "category"), name, version: 1 };
  store.categories.set(category.id, category);
  remember(store, request, { kind: "category", resultId: category.id, content: JSON.stringify({ name }) });
  return ok(201, { ...category, productCount: 0 });
}

/**
 * PATCH /categories/{id}: rename. Repeated, refused and already in place are as for products.
 * @param {Store} store
 * @param {{ id: string, body: unknown }} input
 * @returns {Result}
 */
export function updateCategory(store, { id, body }) {
  const data = forThisData(store, body);
  if (!data.ok) return data.result;
  const checked = validateCategory(data.body, { edit: true });
  if (!checked.ok) return invalid(checked.fields);
  const { name, version, requestId, replaces } = checked.value;
  const request = { requestId, replaces };
  const category = store.categories.get(id);
  const current = categoryViews(store).find((c) => c.id === id);
  const earlier = earlierEdit(store, requestId, "rename", id, { name });
  if (earlier === "same" && current) return ok(200, { ...current, replayed: true });
  if (earlier === "other") return alreadyRecorded("Your earlier change was saved", { recorded: [requestId] });
  if (earlier === "replaced") return replacedSince();
  if (store.requests.size >= MAX_REQUESTS) return demoFull();
  if (!category) return refuseEdit(store, request, fail(404, "not_found", "That category doesn't exist. It may have been reset."));
  const inPlace = version !== category.version && name === category.name;
  if (version !== category.version && !inPlace) return refuseEdit(store, request, fail(409, "version_conflict", "This category changed since you opened it.", { current }));
  if (categoryNamed(store, name, id)) {
    return refuseEdit(store, request, fail(409, "duplicate_category", "That category already exists.", { fields: { name: "A category with this name already exists." } }));
  }
  if (earlier === "refused") return refuseEdit(store, request, refusedBefore());
  const updated = inPlace ? category : { ...category, name, version: category.version + 1 };
  store.categories.set(id, updated);
  remember(store, request, { kind: "rename", resultId: id, content: JSON.stringify({ name }) });
  return ok(200, { ...updated, productCount: current?.productCount ?? 0 });
}

/**
 * POST /reset: back to the demo data. It names the data it is meant for, as
 * every write does, so a retry (or a second person's press) doesn't wipe what
 * was done since.
 * @param {Store} store
 * @param {{ body?: unknown }} input
 * @param {number} now
 * @returns {Result}
 */
export function resetDemo(store, { body }, now) {
  const meant = typeof body === "object" && body !== null && "dataSetId" in body ? body.dataSetId : undefined;
  if (typeof meant !== "string" || meant === "") return noDataSet();
  const reset = meant === store.dataSetId;
  if (reset) resetStore(store, now);
  return ok(200, { reset, resetAt: store.seededAt, dataSetId: store.dataSetId });
}

/** Kept for the client's types: what GET /products returns. */
/** @typedef {{ products: ProductView[], categories: CategoryView[], overview: import("../types.mjs").Overview, seededAt: string, dataSetId: string }} ProductList */
