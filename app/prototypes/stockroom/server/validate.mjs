// @ts-check
// Hand-written validation (plan §5): each validator returns the clean value,
// or a plain-language message per field. Unknown keys are refused, strings
// trimmed, SKUs uppercased.
/** @import { MovementType, Reason, Unit } from "../types.mjs" */
import { region } from "../../../../lib/region.mjs";
import { LIMITS, REASONS, SKU_PATTERN, UNITS } from "../data.mjs";
import { cleanSku, cleanText } from "../format.mjs";

/** @typedef {Record<string, string>} Fields */
/**
 * @template T
 * @typedef {{ ok: true, value: T } | { ok: false, fields: Fields }} Result
 */

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * @param {Record<string, unknown>} body
 * @param {readonly string[]} allowed
 * @param {Fields} fields
 */
function refuseUnknown(body, allowed, fields) {
  for (const key of Object.keys(body)) if (!allowed.includes(key)) fields[key] = "This field isn't accepted.";
}

/**
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 */
const isIntegerIn = (value, min, max) => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

const ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

/**
 * The id a client gives one intended operation, so a retry is recognised.
 * @param {unknown} value
 * @param {Fields} fields
 */
function requestIdOf(value, fields) {
  if (typeof value === "string" && ID_PATTERN.test(value)) return value;
  fields.requestId = "A request id is required.";
  return "";
}

/**
 * Earlier requests this one takes the place of, whose answers never came.
 * @param {unknown} value
 * @param {Fields} fields
 * @returns {string[]}
 */
function replacesOf(value, fields) {
  if (value === undefined) return [];
  if (Array.isArray(value) && value.length <= LIMITS.maxReplaces && value.every((id) => typeof id === "string" && ID_PATTERN.test(id))) return value;
  fields.replaces = `Up to ${LIMITS.maxReplaces} earlier request ids.`;
  return [];
}

/** @param {unknown} value */
const isVersion = (value) => isIntegerIn(value, 1, Number.MAX_SAFE_INTEGER);

/**
 * @param {unknown} value
 * @param {string} label
 * @param {number} max
 * @param {Fields} fields
 * @param {string} key
 */
function text(value, label, max, fields, key) {
  if (typeof value !== "string" || value.trim() === "") {
    fields[key] = `${label} is required.`;
    return "";
  }
  const clean = cleanText(value);
  if (clean.length > max) fields[key] = `${label} can be at most ${max} characters.`;
  return clean;
}

const PRODUCT_KEYS = ["sku", "name", "categoryId", "unit", "unitCost", "reorderPoint"];

/**
 * @typedef {{ sku: string, name: string, categoryId: string, unit: Unit, unitCost: number, reorderPoint: number }} ProductFields
 */

/**
 * @param {Partial<Record<keyof ProductFields, unknown>>} body
 * @param {Fields} fields
 * @param {boolean} partial
 * @returns {Partial<ProductFields>}
 */
function productFields(body, fields, partial) {
  /** @type {Partial<ProductFields>} */
  const value = {};
  const has = (/** @type {string} */ key) => !partial || key in body;
  if (has("sku")) {
    const sku = typeof body.sku === "string" ? cleanSku(body.sku) : "";
    if (!sku) fields.sku = "SKU is required.";
    else if (!SKU_PATTERN.test(sku)) fields.sku = "SKU: 3–20 letters, digits or hyphens, starting with a letter or digit.";
    value.sku = sku;
  }
  if (has("name")) value.name = text(body.name, "Name", LIMITS.nameLength, fields, "name");
  if (has("categoryId")) {
    if (typeof body.categoryId !== "string" || body.categoryId === "") fields.categoryId = "Choose a category.";
    else value.categoryId = body.categoryId;
  }
  if (has("unit")) {
    const unit = UNITS.find((u) => u === body.unit);
    if (!unit) fields.unit = "Choose a unit.";
    else value.unit = unit;
  }
  if (has("unitCost")) {
    if (!isIntegerIn(body.unitCost, 0, LIMITS.maxUnitCost)) fields.unitCost = `Unit cost must be between ${region.formatMoney(0)} and ${region.formatMoney(LIMITS.maxUnitCost)}.`;
    else value.unitCost = /** @type {number} */ (body.unitCost);
  }
  if (has("reorderPoint")) {
    if (!isIntegerIn(body.reorderPoint, 0, LIMITS.maxReorderPoint)) fields.reorderPoint = `Reorder point must be a whole number from 0 to ${region.formatNumber(LIMITS.maxReorderPoint)}.`;
    else value.reorderPoint = /** @type {number} */ (body.reorderPoint);
  }
  return value;
}

/**
 * POST /products
 * @param {unknown} body
 * @returns {Result<ProductFields & { openingLevel: number, requestId: string, replaces: string[] }>}
 */
export function validateNewProduct(body) {
  if (!isObject(body)) return { ok: false, fields: { body: "Send a JSON object." } };
  /** @type {Fields} */
  const fields = {};
  refuseUnknown(body, [...PRODUCT_KEYS, "openingLevel", "requestId", "replaces"], fields);
  const requestId = requestIdOf(body.requestId, fields);
  const replaces = replacesOf(body.replaces, fields);
  const value = productFields(body, fields, false);
  let openingLevel = 0;
  if (body.openingLevel !== undefined) {
    if (!isIntegerIn(body.openingLevel, 0, LIMITS.maxQuantity)) fields.openingLevel = `Opening level must be a whole number from 0 to ${region.formatNumber(LIMITS.maxQuantity)}.`;
    else openingLevel = /** @type {number} */ (body.openingLevel);
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { .../** @type {ProductFields} */ (value), openingLevel, requestId, replaces } };
}

/**
 * PATCH /products/{id}
 * @param {unknown} body
 * @returns {Result<Partial<ProductFields> & { version: number, requestId: string, replaces: string[] }>}
 */
export function validateProductEdit(body) {
  if (!isObject(body)) return { ok: false, fields: { body: "Send a JSON object." } };
  /** @type {Fields} */
  const fields = {};
  refuseUnknown(body, [...PRODUCT_KEYS, "version", "requestId", "replaces"], fields);
  const requestId = requestIdOf(body.requestId, fields);
  const replaces = replacesOf(body.replaces, fields);
  if (!isVersion(body.version)) fields.version = "Version is required.";
  const value = productFields(body, fields, true);
  if (Object.keys(value).length === 0 && !("body" in fields)) fields.body = "Nothing to change.";
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { ...value, version: /** @type {number} */ (body.version), requestId, replaces } };
}

/**
 * @typedef {{ requestId: string, replaces: string[], type: MovementType, reason: Reason, quantity: number, note?: string, countedLevel?: number, version?: number }} MovementInput
 */

/**
 * POST /products/{id}/movements. Received and shipped take a positive amount
 * (the type gives the sign); an adjustment takes a signed, non-zero change
 * whose sign must fit its reason; a stocktake takes the counted level and
 * the version it was based on.
 * @param {unknown} body
 * @returns {Result<MovementInput>}
 */
export function validateMovement(body) {
  if (!isObject(body)) return { ok: false, fields: { body: "Send a JSON object." } };
  /** @type {Fields} */
  const fields = {};
  const stocktake = body.reason === "stocktake";
  refuseUnknown(body, ["requestId", "replaces", "type", "reason", stocktake ? "countedLevel" : "quantity", "note", "version"], fields);
  const requestId = requestIdOf(body.requestId, fields);
  const replaces = replacesOf(body.replaces, fields);
  const type = /** @type {MovementType | undefined} */ (["received", "shipped", "adjusted"].find((t) => t === body.type));
  if (!type) fields.type = "Choose received, shipped or adjusted.";
  const reason = type ? /** @type {readonly Reason[]} */ (REASONS[type]).find((r) => r === body.reason) : undefined;
  if (type && !reason) fields.reason = "Choose a reason that fits.";
  let quantity = 0;
  /** @type {number | undefined} */
  let countedLevel;
  if (stocktake) {
    if (!isIntegerIn(body.countedLevel, 0, LIMITS.maxCount)) fields.countedLevel = "Enter the number counted.";
    else countedLevel = /** @type {number} */ (body.countedLevel);
    if (!isVersion(body.version)) fields.version = "A stocktake needs the version it was counted against.";
  } else if (type === "adjusted") {
    if (!isIntegerIn(body.quantity, -LIMITS.maxQuantity, LIMITS.maxQuantity) || body.quantity === 0) fields.quantity = "Enter a change other than 0.";
    else quantity = /** @type {number} */ (body.quantity);
    if (quantity !== 0 && (reason === "damaged" || reason === "lost") && quantity > 0) fields.quantity = "Damaged or lost stock is a reduction.";
    if (quantity !== 0 && reason === "found" && quantity < 0) fields.quantity = "Found stock is an increase.";
  } else {
    if (!isIntegerIn(body.quantity, 1, LIMITS.maxQuantity)) fields.quantity = `Enter a whole number from 1 to ${region.formatNumber(LIMITS.maxQuantity)}.`;
    else quantity = /** @type {number} */ (body.quantity);
  }
  if (!stocktake && body.version !== undefined && !isVersion(body.version)) fields.version = "Version must be a whole number.";
  /** @type {string | undefined} */
  let note;
  if (body.note !== undefined && body.note !== "") {
    if (typeof body.note !== "string") fields.note = "Note must be text.";
    else {
      note = cleanText(body.note);
      if (note.length > LIMITS.noteLength) fields.note = `Note can be at most ${LIMITS.noteLength} characters.`;
      if (note === "") note = undefined;
    }
  }
  if (Object.keys(fields).length > 0 || !type || !reason) return { ok: false, fields };
  /** @type {MovementInput} */
  const value = { requestId, replaces, type, reason, quantity: type === "shipped" ? -quantity : quantity };
  if (note) value.note = note;
  if (countedLevel !== undefined) value.countedLevel = countedLevel;
  if (typeof body.version === "number") value.version = body.version;
  return { ok: true, value };
}

/**
 * POST /categories and PATCH /categories/{id} (with version).
 * @param {unknown} body
 * @param {{ edit: boolean }} options
 * @returns {Result<{ name: string, version: number, requestId: string, replaces: string[] }>}
 */
export function validateCategory(body, { edit }) {
  if (!isObject(body)) return { ok: false, fields: { body: "Send a JSON object." } };
  /** @type {Fields} */
  const fields = {};
  refuseUnknown(body, ["name", "requestId", "replaces", ...(edit ? ["version"] : [])], fields);
  const name = text(body.name, "Name", LIMITS.categoryNameLength, fields, "name");
  const requestId = requestIdOf(body.requestId, fields);
  const replaces = replacesOf(body.replaces, fields);
  if (edit && !isVersion(body.version)) fields.version = "Version is required.";
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { name, version: edit ? /** @type {number} */ (body.version) : 0, requestId, replaces } };
}
