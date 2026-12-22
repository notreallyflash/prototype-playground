"use client";

import { XIcon } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { api, type ApiError, type ProductDetail } from "./api-client";
import { formatMoney, formatQuantity, unitLabel } from "./format.mjs";
import { History } from "./history";
import { daysLeftText } from "./product-table";
import { RecordForm } from "./record-form";
import { Sparkline } from "./sparkline";
import { StatusMark } from "./status";
import type { CategoryView } from "./types.mjs";
import { useMediaQuery } from "./use-media-query";

type Loaded = { id: string; data: ProductDetail | null; error: ApiError | null };

type ProductSheetProps = {
  productId: string | null;
  categories: CategoryView[];
  /** Where focus returns when the sheet closes, however it closes (Back included). */
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** After any change, so the list and overview catch up. */
  onChanged: () => void;
  /** The Edit action (stage 6), given the loaded product. */
  editAction?: (detail: ProductDetail, reload: () => Promise<void>) => ReactNode;
};

/**
 * One product: level and status, 30-day sparkline, Record, history (W2–W4,
 * W7, W8). A side panel from lg: up, a bottom sheet below (as the control
 * panel). Its URL (?product=…) can be shared, and Back closes it.
 */
export function ProductSheet({ productId, categories, returnFocus, onClose, onChanged, editAction }: ProductSheetProps) {
  const wide = useMediaQuery("(min-width: 1024px)");
  // Keep showing the last product while the sheet animates closed.
  const [shownId, setShownId] = useState(productId);
  if (productId !== null && productId !== shownId) setShownId(productId);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!productId) return;
    let live = true;
    void api.product(productId).then((r) => {
      if (live) setLoaded({ id: productId, data: r.ok ? r.data : null, error: r.ok ? null : r.error });
    });
    return () => {
      live = false;
    };
  }, [productId]);

  const reload = useCallback(async () => {
    if (!shownId) return;
    const r = await api.product(shownId);
    setLoaded({ id: shownId, data: r.ok ? r.data : null, error: r.ok ? null : r.error });
  }, [shownId]);

  const current = loaded && loaded.id === shownId ? loaded : null;
  const detail = current?.data ?? null;
  const product = detail?.product;
  const category = product ? categories.find((c) => c.id === product.categoryId)?.name : undefined;

  return (
    <Sheet open={productId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side={wide ? "right" : "bottom"}
        showCloseButton={false}
        finalFocus={returnFocus}
        className={wide ? "w-full gap-0 motion-reduce:transition-none sm:max-w-md" : "max-h-[90dvh] gap-0 rounded-t-2xl motion-reduce:transition-none"}
      >
        <div className="flex items-start justify-between gap-2 border-b py-2 pr-2 pl-4">
          <div className="flex min-w-0 flex-col gap-1 py-2">
            <SheetTitle className="font-display text-xl leading-tight font-[650]">{product?.name ?? (current?.error ? "Product" : "Loading…")}</SheetTitle>
            <SheetDescription className="annotation">
              {product ? `${product.sku} · ${category ?? "No category"} · ${unitLabel(product.unit)}` : " "}
            </SheetDescription>
          </div>
          <SheetClose render={<Button variant="ghost" size="icon" className="size-11 shrink-0" />}>
            <XIcon />
            <span className="sr-only">Close</span>
          </SheetClose>
        </div>

        <div className="flex flex-col gap-7 overflow-y-auto px-4 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]" aria-busy={!current || undefined}>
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
                  {editAction?.(detail, reload)}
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
        </div>
      </SheetContent>
    </Sheet>
  );
}
