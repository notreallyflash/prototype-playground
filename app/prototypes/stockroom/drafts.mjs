// @ts-check
// What people have typed but not saved, as plain data. Pure: kept outside the
// forms (draft-store.ts holds it), so closing a sheet, a failed refresh or a
// reload can't lose it.
/** @import { CategoryDraft, FormProblem, NewCategoryDraft, ProductDraft, ProductValues, RecordDraft } from "./drafts.mjs" */
/** @import { RecordForm } from "./record.mjs" */
import { formatNumber } from "./format.mjs";
import { amountOf, emptyForm, KIND_LABELS, reasonsFor, RECORD_KINDS } from "./record.mjs";

/** @type {readonly (keyof ProductValues)[]} */
export const PRODUCT_FIELDS = ["name", "sku", "categoryId", "unit", "unitCost", "reorderPoint", "openingLevel"];
/** @type {Record<keyof ProductValues, string>} */
export const PRODUCT_LABELS = { name: "Name", sku: "SKU", categoryId: "Category", unit: "Unit", unitCost: "Unit cost", reorderPoint: "Reorder point", openingLevel: "Opening level" };

/** Drafts belong to one product in one data set: after a reset the same id can be another product. */
/** @param {string} dataSetId @param {string} productId */
export const recordKey = (dataSetId, productId) => `record:${dataSetId}:${productId}`;
/** @param {string} dataSetId @param {string} categoryId */
export const categoryKey = (dataSetId, categoryId) => `category:${dataSetId}:${categoryId}`;
export const NEW_PRODUCT_KEY = "new-product";
export const NEW_CATEGORY_KEY = "new-category";
/** @param {string} dataSetId @param {string} productId */
export const editKey = (dataSetId, productId) => `edit:${dataSetId}:${productId}`;

/**
 * The parts of a draft key that belongs to one product or category, or null.
 * @param {string} key
 * @returns {{ kind: "record" | "edit" | "category", dataSetId: string, id: string } | null}
 */
export function parseKey(key) {
  const match = /^(record|edit|category):([^:]+):(.+)$/.exec(key);
  return match ? { kind: /** @type {"record" | "edit" | "category"} */ (match[1]), dataSetId: match[2], id: match[3] } : null;
}

/**
 * Whether a failed send may have been saved all the same: no answer came, or
 * the server failed part-way. Any other answer means it wasn't.
 * @param {{ status: number, code: string }} error
 */
export const isUnanswered = (error) => error.status === 0 || (error.status >= 500 && error.code !== "demo_full");

/**
 * Whether it is still unknown if the first send was saved. The server looks for
 * an earlier use of the id before it refuses for stock, a version or a reset,
 * so those answers settle it; being signed out doesn't.
 * @param {{ status: number, code: string }} error
 * @param {boolean} before
 */
export const staysUnanswered = (error, before) => isUnanswered(error) || (before && ![404, 409, 503].includes(error.status));

/** @param {RecordForm} form */
export const isRecordTyped = (form) => form.amount.trim() !== "" || form.note.trim() !== "";

/** @param {ProductDraft} draft */
export const isProductChanged = (draft) => PRODUCT_FIELDS.some((f) => draft.values[f] !== draft.base[f]);

/**
 * The user's changes on top of the latest product: fields they didn't touch
 * take the latest value. `clash` when someone else changed a field they changed too.
 * @param {ProductValues} values
 * @param {ProductValues} base  what the form started from
 * @param {ProductValues} latest
 * @returns {{ values: ProductValues, clash: boolean }}
 */
export function rebase(values, base, latest) {
  const merged = { ...values };
  let clash = false;
  for (const f of PRODUCT_FIELDS) {
    if (values[f] === base[f]) merged[f] = latest[f];
    else if (latest[f] !== base[f] && latest[f] !== values[f]) clash = true;
  }
  return { values: merged, clash };
}

/** "Received 24 · PO-4117", to say what a draft holds. @param {RecordForm} form */
export function describeEntry(form) {
  const amount = amountOf(form);
  const what = `${KIND_LABELS[form.kind]} ${amount === null ? form.amount.trim() || "(no quantity)" : formatNumber(amount)}`;
  return form.note.trim() ? `${what} · ${form.note.trim()}` : what;
}

/** "Name: Bin bags, SKU: CLN-1". @param {ProductDraft} draft */
export function describeEdit(draft) {
  return PRODUCT_FIELDS.filter((f) => f !== "categoryId" && draft.values[f] !== draft.base[f])
    .map((f) => `${PRODUCT_LABELS[f]}: ${draft.values[f] || "(empty)"}`)
    .concat(draft.values.categoryId !== draft.base.categoryId ? [`Category: ${draft.categoryName || "(none)"}`] : [])
    .join(", ");
}

// Reading back: anything stored becomes a valid draft or null.

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/** @param {unknown} v */
const str = (v) => (typeof v === "string" ? v : "");
/** @param {unknown} v */
const idOrNull = (v) => (typeof v === "string" && v !== "" ? v : null);

/** @param {unknown} raw @returns {RecordDraft | null} */
export function readRecordDraft(raw) {
  if (!isObject(raw) || !isObject(raw.form)) return null;
  const { form } = raw;
  const kind = RECORD_KINDS.find((k) => k === form.kind);
  if (!kind) return null;
  const blank = emptyForm(kind);
  /** @type {RecordForm} */
  const clean = {
    kind,
    amount: str(form.amount),
    reason: reasonsFor(kind).find((r) => r === form.reason) ?? blank.reason,
    direction: form.direction === "add" ? "add" : "remove",
    note: str(form.note),
  };
  const unanswered = raw.unanswered === true;
  if (!isRecordTyped(clean) && !unanswered) return null;
  return { form: clean, requestId: idOrNull(raw.requestId), unanswered, saving: false, problem: null, name: str(raw.name), sku: str(raw.sku) };
}

/** @param {unknown} raw @returns {ProductValues | null} */
function readValues(raw) {
  if (!isObject(raw)) return null;
  return { name: str(raw.name), sku: str(raw.sku), categoryId: str(raw.categoryId), unit: str(raw.unit), unitCost: str(raw.unitCost), reorderPoint: str(raw.reorderPoint), openingLevel: str(raw.openingLevel) };
}

/** @param {unknown} raw @returns {ProductDraft | null} */
export function readProductDraft(raw) {
  if (!isObject(raw)) return null;
  const values = readValues(raw.values);
  const base = readValues(raw.base);
  if (!values || !base || typeof raw.version !== "number") return null;
  return {
    values,
    base,
    version: raw.version,
    categoryName: str(raw.categoryName),
    dataSetId: str(raw.dataSetId),
    requestId: idOrNull(raw.requestId),
    unanswered: raw.unanswered === true,
    saving: false,
    problem: null,
    name: str(raw.name),
  };
}

/** @param {unknown} raw @returns {NewCategoryDraft | null} */
export function readNewCategory(raw) {
  if (!isObject(raw) || (str(raw.text) === "" && idOrNull(raw.requestId) === null)) return null;
  return { text: str(raw.text), requestId: idOrNull(raw.requestId) };
}

/** @param {unknown} raw @returns {CategoryDraft | null} */
export function readCategoryDraft(raw) {
  return isObject(raw) && typeof raw.text === "string" && typeof raw.version === "number" ? { text: raw.text, name: str(raw.name), version: raw.version } : null;
}

/**
 * How a draft is written to storage. One still being sent is stored as
 * unanswered: if the page goes away now, nobody hears the answer.
 * @template {object} T
 * @param {T} draft
 */
export function toStored(draft) {
  const { saving, problem, ...rest } = /** @type {T & { saving?: boolean, problem?: FormProblem | null }} */ (draft);
  void problem;
  return saving ? { ...rest, unanswered: true } : rest;
}
