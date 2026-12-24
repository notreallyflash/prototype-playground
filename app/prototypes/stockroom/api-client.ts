// Typed calls to /api/stockroom. Every call resolves (never throws) to data
// or an error the interface can show; 401 always means "signed out".
import type { CategoryView, DataSetId, Movement, MovementType, Overview, ProductView, Reason, Unit } from "./types.mjs";

export type ProductList = { products: ProductView[]; categories: CategoryView[]; overview: Overview; seededAt: string; dataSetId: DataSetId };
export type ProductDetail = { product: ProductView; movements: Movement[]; series: number[]; dataSetId: DataSetId };
export type Recorded = { movement: Movement; product: ProductView; replayed?: boolean };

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
};
/** `replayed`: it had been created by an earlier request with the same id. */
export type Created<T> = T & { replayed?: boolean };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

/** Every write names the data it is for, so one made before a reset is refused. */
type ForData = { dataSetId: DataSetId };

export type MovementRequest = {
  requestId: string;
  type: MovementType;
  reason: Reason;
  quantity?: number;
  countedLevel?: number;
  note?: string;
  version?: number;
  replaces?: string[];
};
export type ProductFields = { sku: string; name: string; categoryId: string; unit: Unit; unitCost: number; reorderPoint: number };

/** After this the answer is taken as lost, so nothing says Saving… for ever. */
const TIMEOUT_MS = 15_000;

async function call<T>(path: string, init?: { method: string; body: unknown }): Promise<ApiResult<T>> {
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
    if (response.status === 401) return { ok: false, error: { status: 401, code: "signed_out", message: "You've been signed out." } };
    const body = await response.json().catch((error: unknown) => {
      // An answer cut off part-way is a lost answer; one that isn't JSON is an odd one.
      if (error instanceof SyntaxError) return null;
      throw error;
    });
    if (response.ok && body && typeof body === "object" && "data" in body) return { ok: true, data: body.data as T };
    const error = body && typeof body === "object" && body.error && typeof body.error === "object" ? body.error : {};
    return {
      ok: false,
      error: {
        status: response.status,
        code: typeof error.code === "string" ? error.code : "unknown",
        message: typeof error.message === "string" ? error.message : "Something went wrong. Try again.",
        fields: error.fields,
        current: error.current,
        level: error.level,
        movement: error.movement,
      },
    };
  } catch {
    const message = timeout.signal.aborted ? "Trail took too long to answer." : "Couldn't reach Trail. Check your connection and try again.";
    return { ok: false, error: { status: 0, code: "network", message } };
  } finally {
    clearTimeout(timer);
  }
}

const id = (value: string) => encodeURIComponent(value);

export const api = {
  list: () => call<ProductList>("/products"),
  product: (productId: string) => call<ProductDetail>(`/products/${id(productId)}`),
  record: (productId: string, body: MovementRequest & ForData) => call<Recorded>(`/products/${id(productId)}/movements`, { method: "POST", body }),
  createProduct: (body: ProductFields & { openingLevel?: number; requestId: string; replaces?: string[] } & ForData) => call<Created<ProductView>>("/products", { method: "POST", body }),
  updateProduct: (productId: string, body: Partial<ProductFields> & { version: number } & ForData) =>
    call<ProductView>(`/products/${id(productId)}`, { method: "PATCH", body }),
  createCategory: (body: { name: string; requestId: string; replaces?: string[] } & ForData) => call<Created<CategoryView>>("/categories", { method: "POST", body }),
  renameCategory: (categoryId: string, body: { name: string; version: number } & ForData) =>
    call<CategoryView>(`/categories/${id(categoryId)}`, { method: "PATCH", body }),
  reset: (body: ForData) => call<{ reset: boolean; resetAt: string }>("/reset", { method: "POST", body }),
};

/**
 * A fresh id per intended operation, so a double tap or a retry is recorded once. Works
 * on a plain-HTTP LAN address too, where `crypto.randomUUID` doesn't exist.
 */
export { newRequestId } from "./request-id.mjs";
