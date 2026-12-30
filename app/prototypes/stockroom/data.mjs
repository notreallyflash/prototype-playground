// @ts-check
// Constants and the demo catalogue. Everything tunable lives here.
/** @import { AdjustedReason, MovementType, Reason, ReceivedReason, ShippedReason, SortKey, Unit } from "./types.mjs" */

export const DAY_MS = 24 * 60 * 60 * 1000;
/** The stockroom's own clock: every time shown and every day's start, wherever the browser or server is. */
export const TIME_ZONE = "Asia/Kuwait";
/** Kuwait is UTC+3 all year: it has no daylight saving. A test checks this against TIME_ZONE. */
export const UTC_OFFSET_MS = 3 * 60 * 60 * 1000;
/** Days of history used for usage and days left. */
export const USAGE_WINDOW_DAYS = 30;
/** A product with this many days left or fewer is low, whatever its level. */
export const LEAD_TIME_DAYS = 7;
/** A suggested reorder covers this many days of usage. */
export const COVER_DAYS = 30;
/** Days of generated history, and of history returned per product. */
export const HISTORY_DAYS = 90;
/** Points in the sparkline: the level at the end of each of these days. */
export const SERIES_DAYS = 30;
export const SEED = 20261222;

/** Limits, shared by validation and the forms. */
export const LIMITS = {
  nameLength: 80,
  categoryNameLength: 40,
  noteLength: 200,
  maxUnitCost: 10_000_000,
  maxReorderPoint: 100_000,
  maxQuantity: 100_000,
  /** the most a level can reach (20,000 movements of 100,000), so any level can be counted */
  maxCount: 2_000_000_000,
  /** how many unanswered requests one request can take the place of */
  maxReplaces: 10,
};
export const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,19}$/;

/** @type {readonly Unit[]} */
export const UNITS = ["each", "box", "pack", "kg", "litre", "metre"];

/** @type {{ received: readonly ReceivedReason[], shipped: readonly ShippedReason[], adjusted: readonly AdjustedReason[] }} */
export const REASONS = {
  received: ["delivery", "customer-return"],
  shipped: ["order", "internal-use"],
  adjusted: ["damaged", "lost", "found", "correction", "stocktake"],
};

/** @type {Record<Reason, string>} */
export const REASON_LABELS = {
  delivery: "Delivery",
  "customer-return": "Customer return",
  order: "Order",
  "internal-use": "Internal use",
  damaged: "Damaged",
  lost: "Lost",
  found: "Found",
  correction: "Correction",
  stocktake: "Stocktake",
};

/** @type {Record<MovementType, string>} */
export const TYPE_LABELS = { received: "Received", shipped: "Shipped", adjusted: "Adjusted" };

/** @type {Record<SortKey, string>} */
export const SORT_LABELS = {
  name: "Name",
  level: "Level",
  days: "Days left",
  value: "Value",
  recent: "Recent activity",
};

export const CATEGORY_NAMES = ["Packaging", "Cleaning", "Office", "Safety", "Kitchen", "Tools"];

/**
 * The demo catalogue: [sku, name, category index, unit, unit cost (pence),
 * reorder point, average daily demand, plan]. The plan steers the last weeks
 * of generated history so the overview always shows a realistic mix:
 * "ok" stays in stock, "low" runs down below its reorder point, "out" runs out.
 *
 * @type {ReadonlyArray<readonly [string, string, number, Unit, number, number, number, "ok" | "low" | "out"]>}
 */
export const CATALOGUE = [
  ["PKG-BOX-S", "Cardboard box, small", 0, "each", 48, 60, 9, "ok"],
  ["PKG-BOX-M", "Cardboard box, medium", 0, "each", 72, 50, 7, "ok"],
  ["PKG-BOX-L", "Cardboard box, large", 0, "each", 115, 30, 4, "low"],
  ["PKG-TAPE-48", "Parcel tape 48 mm", 0, "each", 165, 24, 3, "ok"],
  ["PKG-WRAP-500", "Bubble wrap 500 mm", 0, "metre", 32, 100, 15, "ok"],
  ["PKG-MAIL-C4", "Padded mailer C4", 0, "each", 38, 80, 10, "low"],
  ["PKG-LBL-100", "Shipping labels, 100", 0, "pack", 425, 6, 0.8, "out"],
  ["PKG-VOID-1", "Paper void fill", 0, "kg", 210, 10, 1.5, "ok"],
  ["PKG-STRAP", "Polypropylene strapping", 0, "metre", 4, 500, 60, "ok"],
  ["PKG-ENV-DL", "Envelopes DL, 50", 0, "pack", 350, 5, 0.6, "ok"],
  ["CLN-BIN-50L", "Bin liners 50L, 200", 1, "box", 1295, 4, 0.6, "ok"],
  ["CLN-SPRAY-750", "Multi-surface spray 750 ml", 1, "each", 189, 12, 1.2, "ok"],
  ["CLN-ROLL-BLUE", "Blue centrefeed roll", 1, "each", 395, 10, 1.1, "low"],
  ["CLN-GLOVE-M", "Nitrile gloves M, 100", 1, "box", 650, 8, 0.9, "ok"],
  ["CLN-GLOVE-L", "Nitrile gloves L, 100", 1, "box", 650, 8, 0.8, "ok"],
  ["CLN-SOAP-5L", "Hand soap 5 litre", 1, "each", 899, 3, 0.25, "ok"],
  ["CLN-MOP-HEAD", "Mop head, cotton", 1, "each", 450, 4, 0.15, "ok"],
  ["CLN-DISINF-5L", "Disinfectant 5 litre", 1, "each", 1150, 2, 0.2, "out"],
  ["CLN-CLOTH-10", "Microfibre cloths, 10", 1, "pack", 699, 5, 0.4, "ok"],
  ["CLN-TOWEL-C", "C-fold hand towels", 1, "box", 2150, 3, 0.3, "ok"],
  ["OFF-A4-80", "Copier paper A4 80 gsm, 5 reams", 2, "box", 2399, 6, 0.7, "low"],
  ["OFF-PEN-BLK", "Ballpoint pens black, 50", 2, "box", 795, 3, 0.15, "ok"],
  ["OFF-STAPLE", "Staples 26/6, 5000", 2, "box", 129, 5, 0.1, "ok"],
  ["OFF-NOTE-76", "Sticky notes 76 × 76, 12", 2, "pack", 550, 4, 0.2, "ok"],
  ["OFF-TONER-59", "Toner cartridge, black", 2, "each", 8995, 2, 0.06, "low"],
  ["OFF-FILE-A4", "Lever arch file A4", 2, "each", 185, 10, 0.4, "ok"],
  ["OFF-MARK-4", "Whiteboard markers, 4", 2, "pack", 399, 4, 0.15, "ok"],
  ["OFF-ENV-C5", "Envelopes C5, 500", 2, "box", 1850, 2, 0.08, "ok"],
  ["OFF-BATT-AA", "Batteries AA, 24", 2, "pack", 1199, 3, 0.12, "ok"],
  ["OFF-TAPE-19", "Clear tape 19 mm", 2, "each", 75, 12, 0.5, "ok"],
  ["SAF-HELM-W", "Safety helmet, white", 3, "each", 520, 6, 0.15, "ok"],
  ["SAF-VEST-L", "Hi-vis vest L", 3, "each", 295, 10, 0.3, "ok"],
  ["SAF-VEST-XL", "Hi-vis vest XL", 3, "each", 295, 10, 0.25, "low"],
  ["SAF-GLASS", "Safety glasses, clear", 3, "each", 245, 12, 0.4, "ok"],
  ["SAF-EAR-200", "Foam earplugs, 200 pairs", 3, "box", 2450, 2, 0.08, "ok"],
  ["SAF-GLOVE-9", "Cut-resistant gloves, size 9", 3, "pack", 375, 12, 0.6, "ok"],
  ["SAF-BOOT-9", "Safety boots, size 9", 3, "each", 3499, 2, 0.05, "ok"],
  ["SAF-FAK-10", "First aid kit, 10 person", 3, "each", 1895, 2, 0.04, "out"],
  ["SAF-MASK-20", "FFP2 masks, 20", 3, "box", 1299, 4, 0.2, "ok"],
  ["SAF-SIGN-WET", "Wet floor sign", 3, "each", 1150, 2, 0.02, "ok"],
  ["KIT-TEA-1100", "Tea bags, 1,100", 4, "box", 1799, 2, 0.08, "ok"],
  ["KIT-COFFEE-1K", "Coffee beans", 4, "kg", 1650, 4, 0.3, "low"],
  ["KIT-MILK-1L", "Semi-skimmed milk", 4, "litre", 115, 10, 3, "ok"],
  ["KIT-SUGAR-1000", "Sugar sticks, 1000", 4, "box", 1150, 2, 0.06, "ok"],
  ["KIT-CUP-8OZ", "Paper cups 8 oz, 1000", 4, "box", 3250, 2, 0.05, "ok"],
  ["KIT-WASH-5L", "Washing-up liquid 5 litre", 4, "each", 699, 2, 0.1, "ok"],
  ["KIT-SPONGE-10", "Scourer sponges, 10", 4, "pack", 249, 4, 0.2, "ok"],
  ["KIT-ROLL-2", "Kitchen roll, 2 rolls", 4, "pack", 175, 10, 0.8, "ok"],
  ["KIT-WATER-24", "Still water 500 ml, 24", 4, "pack", 499, 6, 0.5, "ok"],
  ["KIT-FOIL-30", "Catering foil 30 cm", 4, "each", 899, 2, 0.05, "ok"],
  ["TLS-KNIFE-18", "Snap-off knife 18 mm", 5, "each", 299, 6, 0.1, "ok"],
  ["TLS-BLADE-10", "Snap-off blades, 10", 5, "pack", 349, 10, 0.4, "low"],
  ["TLS-TIE-300", "Cable ties 300 mm, 100", 5, "pack", 425, 8, 0.3, "ok"],
  ["TLS-GLUE-1K", "Hot glue sticks", 5, "kg", 1050, 2, 0.06, "ok"],
  ["TLS-SCREW-440", "Wood screws 4 × 40, 200", 5, "box", 699, 4, 0.1, "ok"],
  ["TLS-TAPE-DUCT", "Duct tape 50 mm", 5, "each", 549, 6, 0.3, "ok"],
  ["TLS-OIL-400", "Penetrating oil 400 ml", 5, "each", 599, 3, 0.08, "ok"],
  ["TLS-LEVEL-600", "Spirit level 600 mm", 5, "each", 1499, 1, 0.01, "ok"],
  ["TLS-TAPE-5M", "Tape measure 5 m", 5, "each", 699, 3, 0.04, "ok"],
  ["TLS-BATT-18V", "18 V battery pack", 5, "each", 6499, 1, 0.02, "ok"],
];
