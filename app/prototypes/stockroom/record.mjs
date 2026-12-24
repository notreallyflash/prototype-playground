// @ts-check
// The record form's rules, kept out of React so they are tested on their own:
// what each choice sends, the live preview line, and the confirmation.
/** @import { AdjustedReason, Movement, Reason, ReceivedReason, ShippedReason, Unit } from "./types.mjs" */
import { LIMITS, REASONS } from "./data.mjs";
import { formatNumber, formatQuantity, parseWhole } from "./format.mjs";

/** @typedef {"received" | "shipped" | "adjusted" | "counted"} RecordKind */
/**
 * @typedef {{ kind: RecordKind, amount: string, reason: Reason, direction: "add" | "remove", note: string }} RecordForm
 */

/** @type {readonly RecordKind[]} */
export const RECORD_KINDS = ["received", "shipped", "adjusted", "counted"];
/** @type {Record<RecordKind, string>} */
export const KIND_LABELS = { received: "Received", shipped: "Shipped", adjusted: "Adjusted", counted: "Counted" };

/**
 * The reasons offered for each choice (Counted is always a stocktake).
 * @param {RecordKind} kind
 * @returns {readonly Reason[]}
 */
export function reasonsFor(kind) {
  if (kind === "counted") return ["stocktake"];
  if (kind === "adjusted") return REASONS.adjusted.filter((r) => r !== "stocktake");
  return REASONS[kind];
}

/** @param {RecordKind} kind @returns {RecordForm} */
export function emptyForm(kind = "received") {
  return { kind, amount: "", reason: reasonsFor(kind)[0], direction: "remove", note: "" };
}

/**
 * The whole number typed, or null. Counted may be 0; the others start at 1.
 * @param {RecordForm} form
 */
export function amountOf(form) {
  const n = parseWhole(form.amount, form.kind === "counted" ? LIMITS.maxCount : LIMITS.maxQuantity);
  return form.kind !== "counted" && n === 0 ? null : n;
}

/**
 * The signed change this form would make at the given level, or null.
 * @param {RecordForm} form
 * @param {number} level
 */
export function changeOf(form, level) {
  const n = amountOf(form);
  if (n === null) return null;
  switch (form.kind) {
    case "received":
      return n;
    case "shipped":
      return -n;
    case "counted":
      return n - level;
    default:
      if (form.reason === "found") return n;
      if (form.reason === "correction") return form.direction === "add" ? n : -n;
      return -n;
  }
}

/** @param {number} n */
const signed = (n) => (n === 0 ? "±0" : `${n > 0 ? "+" : "−"}${formatNumber(Math.abs(n))}`);

/**
 * The live line under the form: "Level 17 → 41", or for a count
 * "Counted 17: −3 (stocktake)". A change that would take the level below
 * zero says how much is on hand instead. Null until a valid amount is typed.
 * @param {RecordForm} form
 * @param {number} level
 */
export function previewOf(form, level) {
  const change = changeOf(form, level);
  if (change === null) return null;
  if (form.kind === "counted") return `Counted ${formatNumber(level + change)}: ${change === 0 ? "matches" : signed(change)} (stocktake)`;
  if (level + change < 0) return `Only ${formatNumber(level)} on hand`;
  return `Level ${formatNumber(level)} → ${formatNumber(level + change)}`;
}

/**
 * The request body, or the field to fix.
 * @param {RecordForm} form
 * @param {{ requestId: string, level: number, version: number }} context
 * @returns {{ ok: true, body: { requestId: string, type: Movement["type"], reason: Reason, quantity?: number, countedLevel?: number, note?: string, version?: number } } | { ok: false, field: "amount" | "note", message: string }}
 */
export function buildRequest(form, { requestId, version }) {
  const n = amountOf(form);
  if (n === null) {
    return { ok: false, field: "amount", message: form.kind === "counted" ? "Enter the number counted (0 or more)." : `Enter a whole number from 1 to ${formatNumber(LIMITS.maxQuantity)}.` };
  }
  const note = form.note.trim();
  if (note.length > LIMITS.noteLength) return { ok: false, field: "note", message: `Keep the note to ${LIMITS.noteLength} characters.` };
  const extra = note ? { note } : {};
  if (form.kind === "counted") return { ok: true, body: { requestId, type: "adjusted", reason: "stocktake", countedLevel: n, version, ...extra } };
  if (form.kind === "adjusted") {
    const quantity = /** @type {number} */ (changeOf(form, 0));
    return { ok: true, body: { requestId, type: "adjusted", reason: /** @type {AdjustedReason} */ (form.reason), quantity, ...extra } };
  }
  /** @type {ReceivedReason | ShippedReason} */
  const reason = /** @type {ReceivedReason | ShippedReason} */ (form.reason);
  return { ok: true, body: { requestId, type: form.kind, reason, quantity: n, ...extra } };
}

/**
 * What this form records, as JSON: equal for the same entry, whatever its
 * request id or the version it is sent with. Null until it is valid.
 * @param {RecordForm} form
 */
export function contentOf(form) {
  const built = buildRequest(form, { requestId: "", level: 0, version: 0 });
  if (!built.ok) return null;
  const { requestId, version, ...content } = built.body;
  void [requestId, version];
  return JSON.stringify(content);
}

/**
 * The confirmation: "Received 24 × Bin liners 50L. Level 41."
 * @param {Movement} movement
 * @param {{ name: string, level: number, unit: Unit }} product
 */
export function confirmationOf(movement, product) {
  const level = `Level ${formatQuantity(product.level, product.unit)}.`;
  const amount = formatNumber(Math.abs(movement.quantity));
  if (movement.reason === "stocktake") {
    return `Counted ${formatNumber(movement.countedLevel ?? product.level)} × ${product.name}: ${movement.quantity === 0 ? "matches" : signed(movement.quantity)}. ${level}`;
  }
  if (movement.type === "adjusted") return `Adjusted ${signed(movement.quantity)} × ${product.name} (${movement.reason}). ${level}`;
  return `${movement.type === "received" ? "Received" : "Shipped"} ${amount} × ${product.name}. ${level}`;
}
