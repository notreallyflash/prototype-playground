// @ts-check
// The list's filters and sort: read from and written to the URL, and applied
// to the loaded products on the client (plan W5).
/** @import { ProductView, Query, SortDir, SortKey, StatusFilter } from "./types.mjs" */

/** @type {readonly SortKey[]} */
export const SORT_KEYS = ["name", "level", "days", "value", "recent"];
/** The natural direction for each sort: what most needs attention first. */
/** @type {Record<SortKey, SortDir>} */
export const DEFAULT_DIR = { name: "asc", level: "asc", days: "asc", value: "desc", recent: "desc" };
/** @type {readonly StatusFilter[]} */
export const STATUS_FILTERS = ["low", "out"];

/** @type {Query} */
export const DEFAULT_QUERY = { q: "", category: null, status: [], sort: "name", dir: "asc" };

/**
 * What Review shows: every low and out product, whatever was searched or
 * filtered before, the most urgent first.
 * @type {Query}
 */
export const ATTENTION_QUERY = { ...DEFAULT_QUERY, status: ["low", "out"], sort: "days", dir: DEFAULT_DIR.days };

/**
 * Anything in the URL becomes a valid query; unknown values fall back to the defaults.
 * @param {{ get(name: string): string | null }} params
 * @returns {Query}
 */
export function parseQuery(params) {
  const q = (params.get("q") ?? "").slice(0, 100);
  const category = params.get("category") || null;
  const status = STATUS_FILTERS.filter((s) => (params.get("status") ?? "").split(",").includes(s));
  const rawSort = params.get("sort");
  const sort = SORT_KEYS.find((key) => key === rawSort) ?? "name";
  const rawDir = params.get("dir");
  const dir = rawDir === "asc" || rawDir === "desc" ? rawDir : DEFAULT_DIR[sort];
  return { q, category, status, sort, dir };
}

/**
 * The query as URL parameters, leaving out defaults, so the plain list has a plain URL.
 * @param {Query} query
 * @returns {URLSearchParams}
 */
export function queryToParams(query) {
  const params = new URLSearchParams();
  if (query.q.trim()) params.set("q", query.q);
  if (query.category) params.set("category", query.category);
  if (query.status.length > 0) params.set("status", STATUS_FILTERS.filter((s) => query.status.includes(s)).join(","));
  if (query.sort !== "name") params.set("sort", query.sort);
  if (query.dir !== DEFAULT_DIR[query.sort]) params.set("dir", query.dir);
  return params;
}

/**
 * Without a category filter that no longer exists (an old link, or a reset), so
 * the list always matches what the filter says.
 * @param {Query} query
 * @param {readonly { id: string }[]} categories
 * @returns {Query}
 */
export function knownCategory(query, categories) {
  return query.category !== null && !categories.some((c) => c.id === query.category) ? { ...query, category: null } : query;
}

/** @param {Query} query */
export function isFiltered(query) {
  return query.q.trim() !== "" || query.category !== null || query.status.length > 0;
}

const collator = new Intl.Collator("en-GB", { sensitivity: "base", numeric: true });

/**
 * @param {string} text
 * @returns {string}
 */
const fold = (text) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Filtered and sorted; ties keep name order, so the result is stable.
 * @param {readonly ProductView[]} products
 * @param {Query} query
 * @returns {ProductView[]}
 */
export function applyQuery(products, query) {
  const words = fold(query.q).split(/\s+/).filter(Boolean);
  const filtered = products.filter((p) => {
    if (query.category && p.categoryId !== query.category) return false;
    if (query.status.length > 0 && !query.status.some((s) => s === p.status)) return false;
    const haystack = fold(`${p.name} ${p.sku}`);
    return words.every((w) => haystack.includes(w));
  });
  const sign = query.dir === "asc" ? 1 : -1;
  /** @param {ProductView} p */
  const key = (p) => {
    switch (query.sort) {
      case "level":
        return p.level;
      case "days":
        // What is out comes before what is low with less than a day left, which
        // is also 0. No usage means no end in sight: last when ascending.
        return p.status === "out" ? -1 : p.daysLeft ?? Number.POSITIVE_INFINITY;
      case "value":
        return p.stockValue;
      case "recent":
        return p.lastMovementAt ? Date.parse(p.lastMovementAt) : Number.NEGATIVE_INFINITY;
      default:
        return 0;
    }
  };
  return filtered
    .map((p) => ({ p, k: key(p) }))
    .sort((a, b) => {
      if (a.k !== b.k) return a.k < b.k ? -sign : sign;
      const byName = collator.compare(a.p.name, b.p.name);
      if (byName !== 0) return query.sort === "name" ? byName * sign : byName;
      return a.p.id < b.p.id ? -1 : a.p.id > b.p.id ? 1 : 0;
    })
    .map(({ p }) => p);
}
