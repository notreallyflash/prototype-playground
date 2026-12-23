// Typed calls to /api/stockroom. Every call resolves (never throws) to data
// or an error the interface can show; 401 always means "signed out".
import type { CategoryView, Movement, MovementType, Overview, ProductView, Reason, Unit } from "./types.mjs";

export type ProductList = { products: ProductView[]; categories: CategoryView[]; overview: Overview; seededAt: string };
export type ProductDetail = { product: ProductView; movements: Movement[]; series: number[] };
export type Recorded = { movement: Movement; product: ProductView; replayed?: boolean };

export type ApiError = {
  /** HTTP status; 0 when the server couldn't be reached */
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string>;
  current?: ProductView;
  level?: number;
};
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export type MovementRequest = {
  requestId: string;
  type: MovementType;
  reason: Reason;
  quantity?: number;
  countedLevel?: number;
  note?: string;
  version?: number;
};
export type ProductFields = { sku: string; name: string; categoryId: string; unit: Unit; unitCost: number; reorderPoint: number };

async function call<T>(path: string, init?: { method: string; body: unknown }): Promise<ApiResult<T>> {
  try {
    const response = await fetch(`/api/stockroom${path}`, {
      method: init?.method ?? "GET",
      headers: init ? { "content-type": "application/json", accept: "application/json" } : { accept: "application/json" },
      body: init ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    if (response.status === 401) return { ok: false, error: { status: 401, code: "signed_out", message: "You've been signed out." } };
    const body = await response.json().catch(() => null);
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
      },
    };
  } catch {
    return { ok: false, error: { status: 0, code: "network", message: "Couldn't reach Trail. Check your connection and try again." } };
  }
}

const id = (value: string) => encodeURIComponent(value);

export const api = {
  list: () => call<ProductList>("/products"),
  product: (productId: string) => call<ProductDetail>(`/products/${id(productId)}`),
  record: (productId: string, body: MovementRequest) => call<Recorded>(`/products/${id(productId)}/movements`, { method: "POST", body }),
  createProduct: (body: ProductFields & { openingLevel?: number }) => call<ProductView>("/products", { method: "POST", body }),
  updateProduct: (productId: string, body: Partial<ProductFields> & { version: number }) =>
    call<ProductView>(`/products/${id(productId)}`, { method: "PATCH", body }),
  createCategory: (name: string) => call<CategoryView>("/categories", { method: "POST", body: { name } }),
  renameCategory: (categoryId: string, name: string, version: number) =>
    call<CategoryView>(`/categories/${id(categoryId)}`, { method: "PATCH", body: { name, version } }),
  reset: () => call<{ resetAt: string }>("/reset", { method: "POST", body: {} }),
};

/**
 * A fresh id per attempt, so a double tap or a retry is recorded once. Works
 * on a plain-HTTP LAN address too, where `crypto.randomUUID` doesn't exist.
 */
export { newRequestId } from "./request-id.mjs";
