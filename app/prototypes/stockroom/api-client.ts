// Typed calls to /api/stockroom. Every call resolves (never throws) to data
// or an error the interface can show; 401 always means "signed out".
import { isCategory, isProduct, isProductDetail, isProductList, isRecorded, isReset, readAnswer } from "./outcome.mjs";
import type { CategoryView, DataSetId, Movement, MovementType, Overview, ProductView, Reason, Unit } from "./types.mjs";

export type ProductList = { products: ProductView[]; categories: CategoryView[]; overview: Overview; seededAt: string; dataSetId: DataSetId };
export type ProductDetail = { product: ProductView; movements: Movement[]; series: number[]; dataSetId: DataSetId };
export type Recorded = Saved<{ movement: Movement; product: ProductView }>;

export type ApiError = {
  /** HTTP status; 0 when the server couldn't be reached */
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string>;
  /** with version_conflict: what it is now (for a category, a CategoryView) */
  current?: ProductView;
  level?: number;
  /** with already_recorded: what the earlier request recorded */
  movement?: Movement;
  /** with already_recorded: which of the ids in the request were recorded, the one described first */
  recorded?: string[];
};
/** `replayed`: it had been saved by an earlier request with the same id. `recorded` then: as in ApiError. */
export type Saved<T> = T & { replayed?: boolean; recorded?: string[] };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

/** Every write names the data it is for, so one made before a reset is refused. */
type ForData = { dataSetId: DataSetId };
/** Every write but a reset has an id, so it is saved once however often it is sent (operations.mjs). */
type Identified = { requestId: string; replaces?: string[] };

export type MovementRequest = Identified & {
  type: MovementType;
  reason: Reason;
  quantity?: number;
  countedLevel?: number;
  note?: string;
  version?: number;
};
export type ProductFields = { sku: string; name: string; categoryId: string; unit: Unit; unitCost: number; reorderPoint: number };

/** After this the answer is taken as lost, so nothing says Saving… for ever. */
const TIMEOUT_MS = 15_000;

async function call<T>(path: string, isExpected: (data: unknown) => boolean, init?: { method: string; body: unknown }): Promise<ApiResult<T>> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`/api/stockroom${path}`, {
      method: init?.method ?? "GET",
      headers: init ? { "content-type": "application/json", accept: "application/json" } : { accept: "application/json" },
      body: init ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: timeout.signal,
    });
    const answer = readAnswer(response.status, await response.text(), isExpected);
    if (answer.ok) return { ok: true, data: answer.data as T };
    const { message = response.status === 401 ? "You've been signed out." : "Trail's answer couldn't be read." } = answer.error as { message?: string };
    return { ok: false, error: { ...answer.error, status: response.status, code: answer.code, message } };
  } catch {
    const message = timeout.signal.aborted ? "Trail took too long to answer." : "Couldn't reach Trail. Check your connection and try again.";
    return { ok: false, error: { status: 0, code: "network", message } };
  } finally {
    clearTimeout(timer);
  }
}

const id = (value: string) => encodeURIComponent(value);

export const api = {
  list: () => call<ProductList>("/products", isProductList),
  product: (productId: string) => call<ProductDetail>(`/products/${id(productId)}`, isProductDetail),
  record: (productId: string, body: MovementRequest & ForData) => call<Recorded>(`/products/${id(productId)}/movements`, isRecorded, { method: "POST", body }),
  createProduct: (body: ProductFields & { openingLevel?: number } & Identified & ForData) => call<Saved<ProductView>>("/products", isProduct, { method: "POST", body }),
  updateProduct: (productId: string, body: Partial<ProductFields> & { version: number } & Identified & ForData) =>
    call<Saved<ProductView>>(`/products/${id(productId)}`, isProduct, { method: "PATCH", body }),
  createCategory: (body: { name: string } & Identified & ForData) => call<Saved<CategoryView>>("/categories", isCategory, { method: "POST", body }),
  renameCategory: (categoryId: string, body: { name: string; version: number } & Identified & ForData) =>
    call<Saved<CategoryView>>(`/categories/${id(categoryId)}`, isCategory, { method: "PATCH", body }),
  reset: (body: ForData) => call<{ reset: boolean; resetAt: string }>("/reset", isReset, { method: "POST", body }),
};

/**
 * A fresh id per intended operation, so a double tap or a retry is recorded once. Works
 * on a plain-HTTP LAN address too, where `crypto.randomUUID` doesn't exist.
 */
export { newRequestId } from "./request-id.mjs";
