// @ts-check
// What an answer says about the change it answers. Only the server's own words
// count: a timeout, a 408, a cut-off answer or an error page from something in
// between says nothing about whether the change was saved, whatever its status.

/**
 * The server decided about this very request, for good: its id is remembered as
 * saved or refused, or the same content can never pass. By code, with its status.
 * @type {Readonly<Record<string, number>>}
 */
const FINAL = {
  validation_failed: 400,
  not_found: 404,
  category_not_found: 404,
  already_recorded: 409,
  data_reset: 409,
  duplicate_category: 409,
  duplicate_sku: 409,
  insufficient_stock: 409,
  refused: 409,
  replaced: 409,
  version_conflict: 409,
  demo_full: 503,
};

/** This copy was turned away before it reached the data. An earlier one may not have been. */
const TURNED_AWAY = new Set(["signed_out", "cross_origin", "origin_not_configured", "invalid_json", "unsupported_media_type", "too_large"]);

/** @typedef {{ status: number, code: string }} Failure */

/** @param {Failure} error */
export const isFinal = ({ status, code }) => Object.hasOwn(FINAL, code) && FINAL[code] === status;

/** Whether a failed send may have been saved all the same. @param {Failure} error */
export const isUnanswered = (error) => !isFinal(error) && !TURNED_AWAY.has(error.code);

/** What the gate says to anyone signed out (proxy.ts and lib/access/server.ts). */
const SIGNED_OUT = "Sign in to Trail first.";

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Reads an answer. Anything but a complete answer of the server's own, in the
 * shape this request gets, is "unreadable".
 * @param {number} status
 * @param {string} text
 * @param {(data: unknown) => boolean} isExpected
 * @returns {{ ok: true, data: unknown } | { ok: false, code: string, error: Record<string, unknown> }}
 */
export function readAnswer(status, text, isExpected) {
  /** @type {unknown} */
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    // Not JSON, or cut off.
  }
  const answer = isObject(body) ? body : {};
  if (status >= 200 && status < 300) return isExpected(answer.data) ? { ok: true, data: answer.data } : { ok: false, code: "unreadable", error: {} };
  if (status === 401 && (text.trim() === SIGNED_OUT || answer.error === SIGNED_OUT)) return { ok: false, code: "signed_out", error: {} };
  const { error } = answer;
  // "An earlier one was recorded" is only an answer if it says which.
  const complete = isObject(error) && (error.code !== "already_recorded" || (Array.isArray(error.recorded) && error.recorded.length > 0 && error.recorded.every((id) => typeof id === "string")));
  if (complete && typeof error.code === "string" && typeof error.message === "string") return { ok: false, code: error.code, error };
  return { ok: false, code: "unreadable", error: {} };
}

// The shape of each kind of data, as far as the page relies on it.
/** @param {unknown} v */
export const isProduct = (v) => isObject(v) && typeof v.id === "string" && typeof v.name === "string" && Number.isInteger(v.version) && Number.isInteger(v.level);
/** @param {unknown} v */
export const isCategory = (v) => isObject(v) && typeof v.id === "string" && typeof v.name === "string" && Number.isInteger(v.version);
/** @param {unknown} v */
export const isRecorded = (v) => isObject(v) && isProduct(v.product) && isObject(v.movement) && typeof v.movement.id === "string" && Number.isInteger(v.movement.quantity);
/** @param {unknown} v */
export const isProductDetail = (v) => isObject(v) && isProduct(v.product) && Array.isArray(v.movements) && Array.isArray(v.series) && typeof v.dataSetId === "string";
/** @param {unknown} v */
export const isProductList = (v) => isObject(v) && Array.isArray(v.products) && Array.isArray(v.categories) && isObject(v.overview) && typeof v.dataSetId === "string";
/** @param {unknown} v */
export const isReset = (v) => isObject(v) && typeof v.reset === "boolean";
