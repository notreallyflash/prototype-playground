// Shared shapes for Stockroom. Declarations only: the .mjs logic imports
// them in JSDoc as "./types.mjs" (TypeScript resolves that to this file;
// there is no runtime module), the components import them directly. Money is
// in integer pence (GBP), quantities are integers, dates are ISO strings (UTC).

export type Unit = "each" | "box" | "pack" | "kg" | "litre" | "metre";

export type Category = {
  id: string;
  name: string;
  version: number;
};

export type CategoryView = Category & { productCount: number };

export type Product = {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  unit: Unit;
  /** pence */
  unitCost: number;
  reorderPoint: number;
  createdAt: string;
  /** +1 on every edit and every movement */
  version: number;
};

export type MovementType = "received" | "shipped" | "adjusted";
export type ReceivedReason = "delivery" | "customer-return";
export type ShippedReason = "order" | "internal-use";
export type AdjustedReason = "damaged" | "lost" | "found" | "correction" | "stocktake";
export type Reason = ReceivedReason | ShippedReason | AdjustedReason;

export type Movement = {
  id: string;
  productId: string;
  type: MovementType;
  /** the signed change: received > 0, shipped < 0, adjusted ≠ 0 (0 only for a stocktake) */
  quantity: number;
  reason: Reason;
  note?: string;
  /** only for a stocktake: what was counted */
  countedLevel?: number;
  at: string;
};

export type StockStatus = "in-stock" | "low" | "out";

/** A product with everything derived from its movements. Never stored. */
export type ProductView = Product & {
  level: number;
  status: StockStatus;
  /** average units shipped per day over the last 30 days; null when none */
  dailyUsage: number | null;
  /** null when there was no usage in the last 30 days */
  daysLeft: number | null;
  /** 0 unless low or out */
  suggestedReorder: number;
  /** level × unitCost, pence */
  stockValue: number;
  /** the latest movement's time, or null */
  lastMovementAt: string | null;
};

export type Overview = {
  /** low + out */
  attention: number;
  /** pence */
  stockValue: number;
  movementsThisWeek: number;
};

export type SortKey = "name" | "level" | "days" | "value" | "recent";
export type SortDir = "asc" | "desc";
export type StatusFilter = "low" | "out";

/** The list's filters and sort, as kept in the URL. */
export type Query = {
  q: string;
  category: string | null;
  status: StatusFilter[];
  sort: SortKey;
  dir: SortDir;
};

/** One set of demo data. A reset starts a new one, in which product ids are used again. */
export type DataSetId = string;

export type SeedData = {
  categories: Category[];
  products: Product[];
  movements: Movement[];
};
