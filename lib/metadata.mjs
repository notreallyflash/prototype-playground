// Shared metadata.json rules. Plain JS so the Node scripts in /scripts can use
// it without a build step; types live in metadata.d.mts.
//
// The shape is fixed by the original brief. Do not add, rename or drop keys.

export const METADATA_KEYS = [
  "title",
  "description",
  "tags",
  "createdAt",
  "updatedAt",
  "hidden",
  "public",
];

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
// Full ISO 8601 timestamp with time and zone, e.g. 2026-12-17T10:30:00.000Z
const ISO_TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Returns a list of problems; an empty list means the metadata is valid.
 * @param {unknown} data
 * @returns {string[]}
 */
export function validateMetadata(data) {
  const errors = [];
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return ["metadata.json must be a JSON object"];
  }

  for (const key of Object.keys(data)) {
    if (!METADATA_KEYS.includes(key)) errors.push(`unknown key "${key}"`);
  }
  for (const key of METADATA_KEYS) {
    if (!(key in data)) errors.push(`missing key "${key}"`);
  }

  const m = /** @type {Record<string, unknown>} */ (data);
  if ("title" in m && (typeof m.title !== "string" || !m.title.trim()))
    errors.push(`"title" must be a non-empty string`);
  if ("description" in m && typeof m.description !== "string")
    errors.push(`"description" must be a string`);
  if (
    "tags" in m &&
    (!Array.isArray(m.tags) || m.tags.some((t) => typeof t !== "string"))
  )
    errors.push(`"tags" must be an array of strings`);
  if (
    "createdAt" in m &&
    (typeof m.createdAt !== "string" ||
      !DATE_ONLY.test(m.createdAt) ||
      Number.isNaN(Date.parse(m.createdAt)))
  )
    errors.push(`"createdAt" must be a date in YYYY-MM-DD form`);
  if (
    "updatedAt" in m &&
    (typeof m.updatedAt !== "string" ||
      !ISO_TIMESTAMP.test(m.updatedAt) ||
      Number.isNaN(Date.parse(m.updatedAt)))
  )
    errors.push(`"updatedAt" must be a full ISO timestamp`);
  if ("hidden" in m && typeof m.hidden !== "boolean")
    errors.push(`"hidden" must be true or false`);
  if ("public" in m && typeof m.public !== "boolean")
    errors.push(`"public" must be true or false`);

  return errors;
}
