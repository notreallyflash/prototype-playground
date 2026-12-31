// @ts-check
// What people have typed but not saved, as plain data. Pure: kept outside the
// forms (draft-store.ts holds it), so closing a sheet, a failed refresh or a
// reload can't lose it.
/** @import { CategoryDraft, FormProblem, Missed, NewCategoryDraft, Operation, ProductDraft, ProductValues, RecordDraft } from "./drafts.mjs" */
/** @import { RecordForm } from "./record.mjs" */
import { cleanSku, cleanText, formatNumber, parseMoney, parseWhole } from "./format.mjs";
import { amountOf, emptyForm, KIND_LABELS, reasonsFor, RECORD_KINDS, unknownBasis } from "./record.mjs";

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

/** @param {RecordForm} form */
export const isRecordTyped = (form) => form.amount.trim() !== "" || form.note.trim() !== "";

/**
 * Whether two values of a field are the same once saved, however they are typed:
 * "2.5" and "2.50", "cln-1" and "CLN-1". What can't be read is compared as typed.
 * @param {keyof ProductValues} field
 * @param {string} a
 * @param {string} b
 */
export const sameValue = (field, a, b) => a === b || asSaved(field, a) === asSaved(field, b);

/** @param {keyof ProductValues} field @param {string} value @returns {string | number} */
function asSaved(field, value) {
  const text = cleanText(value);
  if (field === "sku") return cleanSku(value);
  if (field === "unitCost") return parseMoney(value) ?? text;
  if (field === "reorderPoint" || field === "openingLevel") return parseWhole(value, Number.MAX_SAFE_INTEGER) ?? text;
  return text;
}

/**
 * Whether there is anything to save. An edit whose answer never came may be in
 * place, so putting the old value back is a change too.
 * @param {ProductDraft} draft
 */
export const isProductChanged = (draft) => PRODUCT_FIELDS.some((f) => touched(draft, f));

/** @param {ProductDraft} draft @param {keyof ProductValues} f */
const touched = ({ values, base, sent }, f) => !sameValue(f, values[f], base[f]) || sent.some((s) => !sameValue(f, s[f], base[f]));

/**
 * The user's changes on top of the latest product: fields they didn't touch
 * take the latest value. A clash is a field they changed that now holds
 * someone else's value; their own unanswered save (sent) isn't one.
 * @param {ProductDraft} draft
 * @param {ProductValues} latest
 * @param {number} version
 * @returns {{ draft: ProductDraft, clashes: (keyof ProductValues)[] }}
 */
export function rebase(draft, latest, version) {
  const { values, base, sent, unsettled } = draft;
  const merged = { ...values };
  /** @type {(keyof ProductValues)[]} */
  const clashes = [];
  for (const f of PRODUCT_FIELDS) {
    const is = (/** @type {ProductValues} */ other) => sameValue(f, latest[f], other[f]);
    if (!touched(draft, f) || is(values)) merged[f] = latest[f];
    else if (!is(base) && !sent.some(is)) clashes.push(f);
  }
  // What was sent, seen from the new base: only the fields it changed still count.
  const seen = sent.map((s) => {
    const next = { ...latest };
    for (const f of PRODUCT_FIELDS) if (!sameValue(f, s[f], base[f])) next[f] = s[f];
    return next;
  });
  const settled = [...seen, ...unsettled.map((o) => o.input)].some((s) => PRODUCT_FIELDS.every((f) => sameValue(f, s[f], latest[f])));
  if (!settled) return { draft: { ...draft, values: merged, base: latest, version, sent: seen, unsettled }, clashes };
  // One is in place, and a copy of any sent for an older version can change nothing
  // now. One sent for this very version still can: it stays in doubt.
  const live = unsettled.filter((o) => o.version !== undefined && o.version >= version);
  return { draft: { ...draft, values: merged, base: latest, version, sent: live.map((o) => o.input), unsettled: live }, clashes };
}

/**
 * Whether the latest product differs from the base only by the user's own
 * unanswered save, so saving again overwrites nobody.
 * @param {ProductDraft} draft
 * @param {ProductValues} latest
 */
export const isOwnSave = ({ base, sent }, latest) => sent.length > 0 && PRODUCT_FIELDS.every((f) => sameValue(f, latest[f], base[f]) || sent.some((s) => sameValue(f, s[f], latest[f])));

/** "Received 24 · PO-4117", to say what a draft holds. @param {RecordForm} form */
export function describeEntry(form) {
  const amount = amountOf(form);
  const what = `${KIND_LABELS[form.kind]} ${amount === null ? form.amount.trim() || "(no quantity)" : formatNumber(amount)}`;
  const why = form.kind !== "adjusted" ? "" : form.reason === "correction" ? ` (correction, ${form.direction})` : ` (${form.reason})`;
  return `${what}${why}${form.note.trim() ? ` · ${form.note.trim()}` : ""}`;
}

/** "Name: Bin bags, SKU: CLN-1". @param {ProductDraft} draft */
export function describeEdit(draft) {
  return PRODUCT_FIELDS.filter((f) => f !== "categoryId" && touched(draft, f))
    .map((f) => `${PRODUCT_LABELS[f]}: ${draft.values[f] || "(empty)"}`)
    .concat(touched(draft, "categoryId") ? [`Category: ${draft.categoryName || "(none)"}`] : [])
    .join(", ");
}

// Reading back: anything stored becomes a valid draft or null.

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/** @param {unknown} v */
const str = (v) => (typeof v === "string" ? v : "");

/** @param {unknown} raw @returns {RecordForm | null} */
function readForm(raw) {
  if (!isObject(raw)) return null;
  const kind = RECORD_KINDS.find((k) => k === raw.kind);
  if (!kind) return null;
  // A count that doesn't say what it was entered against has to be confirmed.
  const basis = readBasis(raw.basis) ?? (kind === "counted" && str(raw.amount).trim() !== "" ? unknownBasis() : null);
  return {
    kind,
    amount: str(raw.amount),
    reason: reasonsFor(kind).find((r) => r === raw.reason) ?? emptyForm(kind).reason,
    direction: raw.direction === "add" ? "add" : "remove",
    note: str(raw.note),
    basis,
  };
}

/** @param {unknown} raw */
function readBasis(raw) {
  if (!isObject(raw) || !Number.isInteger(raw.version)) return null;
  return { version: /** @type {number} */ (raw.version), level: Number.isInteger(raw.level) ? /** @type {number} */ (raw.level) : null };
}

/** @param {unknown} raw @returns {ProductValues | null} */
function readValues(raw) {
  if (!isObject(raw)) return null;
  return { name: str(raw.name), sku: str(raw.sku), categoryId: str(raw.categoryId), unit: str(raw.unit), unitCost: str(raw.unitCost), reorderPoint: str(raw.reorderPoint), openingLevel: str(raw.openingLevel) };
}

/**
 * @template I
 * @param {unknown} raw
 * @param {(raw: unknown) => I | null} readInput
 * @returns {Operation<I>[]}
 */
function readOperations(raw, readInput) {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((o) => {
    const input = isObject(o) ? readInput(o.input) : null;
    if (!isObject(o) || input === null || !str(o.id) || !str(o.content)) return [];
    const version = Number.isInteger(o.version) ? { version: /** @type {number} */ (o.version) } : {};
    return [{ id: str(o.id), content: str(o.content), label: str(o.label), input, dataSetId: str(o.dataSetId), ...version }];
  });
}

/**
 * What only the user can settle: what became of an earlier entry, which nothing
 * else can say again, or whose change to keep.
 * @param {unknown} raw
 * @returns {FormProblem | null}
 */
function readOutcome(raw) {
  if (!isObject(raw) || !str(raw.message)) return null;
  if (raw.kind === "already") return { kind: "already", message: str(raw.message), again: readForm(raw.again), ...(raw.left === true ? { left: true } : {}) };
  const fields = Array.isArray(raw.fields) ? PRODUCT_FIELDS.filter((f) => /** @type {unknown[]} */ (raw.fields).includes(f)) : [];
  return raw.kind === "clash" && fields.length > 0 ? { kind: "clash", message: str(raw.message), fields } : null;
}

/**
 * @template I
 * @param {unknown} raw
 * @param {(raw: unknown) => I | null} readInput
 * @returns {Missed<I>[]}
 */
function readMissed(raw, readInput) {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((m) => {
    const input = isObject(m) ? readInput(m.input) : null;
    return isObject(m) && input !== null && str(m.id) && str(m.label) ? [{ id: str(m.id), label: str(m.label), input, dataSetId: str(m.dataSetId) }] : [];
  });
}

/** @param {unknown} raw @returns {RecordDraft | null} */
export function readRecordDraft(raw) {
  const form = isObject(raw) ? readForm(raw.form) : null;
  if (!isObject(raw) || !form) return null;
  const unsettled = readOperations(raw.unsettled, readForm);
  const typed = isRecordTyped(form);
  const problem = readOutcome(raw.problem);
  const missed = readMissed(raw.missed, readForm);
  if (!typed && unsettled.length === 0 && !problem && missed.length === 0) return null;
  return { form, unsettled, missed, sending: null, problem, kept: typed, name: str(raw.name), sku: str(raw.sku) };
}

/** @param {unknown} raw @returns {ProductDraft | null} */
export function readProductDraft(raw) {
  if (!isObject(raw)) return null;
  const values = readValues(raw.values);
  const base = readValues(raw.base);
  if (!values || !base || typeof raw.version !== "number") return null;
  const sent = Array.isArray(raw.sent) ? raw.sent.flatMap((s) => readValues(s) ?? []) : [];
  const draft = {
    values,
    base,
    version: raw.version,
    sent,
    categoryName: str(raw.categoryName),
    dataSetId: str(raw.dataSetId),
    unsettled: readOperations(raw.unsettled, readValues),
    missed: readMissed(raw.missed, readValues),
    sending: null,
    problem: readOutcome(raw.problem),
    kept: false,
    name: str(raw.name),
  };
  return { ...draft, kept: isProductChanged(draft) };
}

/** @param {unknown} raw */
const readText = (raw) => (typeof raw === "string" && raw !== "" ? raw : null);

/** @param {unknown} raw @returns {NewCategoryDraft | null} */
export function readNewCategory(raw) {
  if (!isObject(raw)) return null;
  const unsettled = readOperations(raw.unsettled, readText);
  const missed = readMissed(raw.missed, readText);
  return str(raw.text) === "" && unsettled.length === 0 && missed.length === 0 ? null : { text: str(raw.text), unsettled, missed, sending: null, problem: str(raw.text) === "" ? null : readOutcome(raw.problem) };
}

/** @param {unknown} raw @returns {CategoryDraft | null} */
export function readCategoryDraft(raw) {
  if (!isObject(raw) || typeof raw.text !== "string" || typeof raw.version !== "number") return null;
  return { text: raw.text, name: str(raw.name), version: raw.version, editing: raw.editing !== false, unsettled: readOperations(raw.unsettled, readText), sending: null, problem: null };
}

/**
 * How a draft is written to storage: without what belongs to this page alone,
 * but with what only the user can settle.
 * One being sent is already among the unsettled, so if the page goes away now,
 * a retry is still recognised.
 * @param {object} draft
 */
export function toStored(draft) {
  const { sending, problem, ...rest } = /** @type {{ sending?: string | null, problem?: FormProblem | null }} */ (draft);
  const outcome = problem?.kind === "already" || problem?.kind === "clash" ? { problem } : {};
  void sending;
  return { ...rest, ...outcome };
}
