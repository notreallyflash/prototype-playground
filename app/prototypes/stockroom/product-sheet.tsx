"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { api, type ApiError, type ProductDetail } from "./api-client";
import { formatMoney, formatQuantity, unitLabel } from "./format.mjs";
import { History } from "./history";
import { Panel } from "./panel";
import { ProductForm } from "./product-form";
import { daysLeftText } from "./product-table";
import { RecordForm } from "./record-form";
import { Sparkline } from "./sparkline";
import { useToast } from "./toast";
import { StatusMark } from "./status";
import type { CategoryView } from "./types.mjs";

type Loaded = {
  id: string;
  data: ProductDetail | null;
  error: ApiError | null;
};

type ProductSheetProps = {
  productId: string | null;
  categories: CategoryView[];
  /** Where focus returns when the sheet closes, however it closes (Back included). */
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** After any change, so the list and overview catch up. */
  onChanged: () => void;
};

/**
 * One product: level and status, 30-day sparkline, Record, history (W2–W4,
 * W7, W8). A side panel from lg: up, a bottom sheet below (as the control
 * panel). Its URL (?product=…) can be shared, and Back closes it.
 */
export function ProductSheet({ productId, categories, returnFocus, onClose, onChanged }: ProductSheetProps) {
  const toast = useToast();
  // Editing replaces the record form and history in the same sheet (W6).
  const [editing, setEditing] = useState<string | null>(null);
  // Keep showing the last product while the sheet animates closed.
  const [shownId, setShownId] = useState(productId);
  if (productId !== null && productId !== shownId) {
    setShownId(productId);
    setEditing(null);
  }
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!productId) return;
    let live = true;
    void api.product(productId).then((r) => {
      if (live)
        setLoaded({
          id: productId,
          data: r.ok ? r.data : null,
          error: r.ok ? null : r.error,
        });
    });
    return () => {
      live = false;
    };
  }, [productId]);

  const reload = useCallback(async () => {
    if (!shownId) return;
    const r = await api.product(shownId);
    setLoaded({
      id: shownId,
      data: r.ok ? r.data : null,
      error: r.ok ? null : r.error,
    });
  }, [shownId]);

  const current = loaded && loaded.id === shownId ? loaded : null;
  const detail = current?.data ?? null;
  const product = detail?.product;
  const category = product ? categories.find((c) => c.id === product.categoryId)?.name : undefined;

  return (
    <Panel
      open={productId !== null}
      onClose={onClose}
      returnFocus={returnFocus}
      busy={!current}
      title={product?.name ?? (current?.error ? "Product" : "Loading…")}
      description={product ? `${product.sku} · ${category ?? "No category"} · ${unitLabel(product.unit)}` : " "}
    >
      {!current && <div aria-hidden className="h-40 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />}
      {current?.error && (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-sm">{current.error.status === 404 ? "That product doesn't exist. It may have been reset." : current.error.message}</p>
          {current.error.status !== 404 && current.error.status !== 401 && (
            <Button variant="outline" className="h-11" onClick={() => void reload()}>
              Try again
            </Button>
          )}
        </div>
      )}
      {product && detail && (
        <>
          <section aria-label="Stock" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="font-display text-4xl leading-none font-[650] tabular-nums">{formatQuantity(product.level, product.unit)}</span>
                <StatusMark status={product.status} className="text-sm" />
              </div>
              {editing !== product.id && (
                <Button variant="outline" className="h-11 rounded-xl" onClick={() => setEditing(product.id)}>
                  Edit
                </Button>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Days left</dt>
                <dd className="annotation text-sm">{daysLeftText(product)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Suggested reorder</dt>
                <dd className="annotation text-sm">
                  {product.suggestedReorder > 0 ? formatQuantity(product.suggestedReorder, product.unit) : product.status === "in-stock" ? "None needed" : "–"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Reorder point</dt>
                <dd className="annotation text-sm">{formatQuantity(product.reorderPoint, product.unit)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Unit cost · value</dt>
                <dd className="annotation text-sm">
                  {formatMoney(product.unitCost)} · {formatMoney(product.stockValue)}
                </dd>
              </div>
            </dl>
            {product.status !== "in-stock" && product.dailyUsage === null && (
              <p className="annotation text-muted-foreground">Not enough history to estimate usage; the suggestion is twice the reorder point.</p>
            )}
            <Sparkline series={detail.series} unit={product.unit} />
          </section>

          {editing === product.id ? (
            <section aria-labelledby="edit-heading" className="flex flex-col gap-4">
              <h3 id="edit-heading" className="font-display text-lg leading-none font-[650]">
                Edit product
              </h3>
              <ProductForm
                product={product}
                categories={categories}
                onCancel={() => setEditing(null)}
                onSaved={(saved) => {
                  setEditing(null);
                  setLoaded((l) => (l && l.data ? { ...l, data: { ...l.data, product: saved } } : l));
                  toast(`Saved ${saved.name}.`);
                  onChanged();
                }}
              />
            </section>
          ) : (
            <>
              <RecordForm
                key={product.id}
                product={product}
                onReview={reload}
                onRecorded={(result) => {
                  setLoaded((l) => (l && l.data ? { ...l, data: { ...l.data, product: result.product } } : l));
                  void reload();
                  onChanged();
                }}
              />

              <section aria-labelledby="history-heading" className="flex flex-col gap-3">
                <h3 id="history-heading" className="font-display text-lg leading-none font-[650]">
                  History
                </h3>
                <History key={product.id} movements={detail.movements} unit={product.unit} />
              </section>
            </>
          )}
        </>
      )}
    </Panel>
  );
}
