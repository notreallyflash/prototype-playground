"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import type { ProductDetail } from "./api-client";
import { peekDraft, writeDraft } from "./draft-store";
import { editKey, isProductChanged, readProductDraft } from "./drafts.mjs";
import { mayMoveFocus, reveal, SignInLink } from "./form-problem";
import { formatMoney, formatQuantity, unitLabel } from "./format.mjs";
import { History } from "./history";
import { LeftoverEntries } from "./leftover-entries";
import { Panel } from "./panel";
import { editNow, ProductForm } from "./product-form";
import { daysLeftText } from "./product-table";
import { RecordForm } from "./record-form";
import { Sparkline } from "./sparkline";
import { useToast } from "./toast";
import { StatusMark } from "./status";
import type { CategoryView } from "./types.mjs";
import { useProduct } from "./use-product";

type ProductSheetProps = {
  productId: string | null;
  /** The list's data set: when it changes, what is open is loaded again. */
  dataSetId: string | undefined;
  categories: CategoryView[];
  /** Where focus returns when the sheet closes, however it closes (Back included). */
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** After any change, so the list and overview catch up. */
  onChanged: () => void;
  /** After every load, so the list can catch up with someone else's change. */
  onLoaded: (detail: ProductDetail) => void;
  isCurrent: (dataSetId: string) => boolean;
};

/**
 * One product: level and status, 30-day sparkline, Record, history (W2–W4,
 * W7, W8). A side panel from lg: up, a bottom sheet below (as the control
 * panel). Its URL (?product=…) can be shared, and Back closes it.
 */
export function ProductSheet({ productId, dataSetId, categories, returnFocus, onClose, onChanged, onLoaded, isCurrent }: ProductSheetProps) {
  const toast = useToast();
  // Editing replaces the record form and history in the same sheet (W6).
  // Null until the product loads: one with an unsaved edit opens on it.
  const [editing, setEditing] = useState<boolean | null>(null);
  const [asked, setAsked] = useState(productId);
  // Keep showing the last product while the sheet animates closed.
  const [shownId, setShownId] = useState(productId);
  if (productId !== asked) {
    setAsked(productId);
    if (productId !== null) {
      setShownId(productId);
      setEditing(null);
    }
  }
  const { loaded, reload, show } = useProduct(productId, onLoaded);
  const editRef = useRef<HTMLButtonElement>(null);
  const editSection = useRef<HTMLElement>(null);

  const current = loaded && loaded.id === shownId ? loaded : null;
  const detail = current?.data ?? null;
  const product = detail?.product;
  const edits = detail ? editKey(detail.dataSetId, detail.product.id) : null;
  const stored = edits ? peekDraft(edits, readProductDraft) : null;
  const draft = stored && product ? editNow(stored, product, categories) : null;
  if (editing === null && detail) setEditing(!!draft && isProductChanged(draft));

  // A save whose answer was lost shows up in the product: its draft has nothing left to say.
  useEffect(() => {
    const kept = edits ? peekDraft(edits, readProductDraft) : null;
    if (!edits || !product || !kept || kept.sending) return;
    const now = editNow(kept, product, categories);
    if (now !== kept) writeDraft(edits, isProductChanged(now) || now.unsettled.length > 0 ? now : null);
  }, [edits, product, categories]);

  /** Back to the record form, with focus on Edit, if this very edit is what's open. */
  const stopEditing = (key: string) => {
    if (editSection.current?.dataset.edit !== key) return;
    const focus = mayMoveFocus(editSection.current);
    flushSync(() => setEditing(false));
    if (focus) editRef.current?.focus();
  };

  // Someone reset the data: show what this id is now. What was typed is kept
  // under the old data set, and shown as such.
  const shownDataSet = detail?.dataSetId;
  useEffect(() => {
    if (productId && dataSetId && shownDataSet && dataSetId !== shownDataSet) void reload(productId);
  }, [productId, dataSetId, shownDataSet, reload]);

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
        <div ref={reveal} role="alert" className="flex flex-col items-start gap-3">
          <p className="text-sm">{current.error.status === 404 ? (
              "That product doesn't exist. It may have been reset."
            ) : current.error.status === 401 ? (
              <>
                You&apos;ve been signed out. <SignInLink />
              </>
            ) : detail ? (
              `Couldn't refresh, so this may be out of date. ${current.error.message}`
            ) : (
              current.error.message
            )}
          </p>
          {current.error.status !== 404 && current.error.status !== 401 && (
            <Button variant="outline" className="h-11" onClick={() => void reload(current.id)}>
              Try again
            </Button>
          )}
        </div>
      )}
      {current && shownId && <LeftoverEntries productId={shownId} current={product && detail ? { dataSetId: detail.dataSetId, sku: product.sku, name: product.name } : null} />}
      {product && detail && (
        <>
          <section aria-label="Stock" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="font-display text-4xl leading-none font-[650] tabular-nums">{formatQuantity(product.level, product.unit)}</span>
                <StatusMark status={product.status} className="ml-0 self-start text-sm" />
              </div>
              {!editing && (
                <Button ref={editRef} variant="outline" className="h-11 rounded-xl" onClick={() => setEditing(true)}>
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
                <dt className="text-muted-foreground">Unit cost · value (KWD)</dt>
                <dd className="annotation text-sm">
                  {formatMoney(product.unitCost, { code: false })} · {formatMoney(product.stockValue, { code: false })}
                </dd>
              </div>
            </dl>
            {product.status !== "in-stock" && product.dailyUsage === null && (
              <p className="annotation text-muted-foreground">Not enough history to estimate usage; the suggestion is twice the reorder point.</p>
            )}
            <Sparkline series={detail.series} unit={product.unit} />
          </section>

          {editing && edits ? (
            <section ref={editSection} data-edit={edits} aria-labelledby="edit-heading" className="flex flex-col gap-4">
              <h3 id="edit-heading" tabIndex={-1} data-form-heading className="font-display text-lg leading-none font-[650]">
                Edit product
              </h3>
              <ProductForm
                key={edits}
                product={product}
                categories={categories}
                dataSetId={detail.dataSetId}
                draftKey={edits}
                onStale={async () => {
                  const latest = await reload(product.id);
                  return latest && { product: latest };
                }}
                onClose={() => stopEditing(edits)}
                onSaved={(saved, { mine, since, dataSetId: savedIn }) => {
                  show(saved, savedIn);
                  if (mine) stopEditing(editKey(savedIn, saved.id));
                  const late = !isCurrent(savedIn) ? ", but the demo data has been reset since" : mine ? "" : " before you cancelled";
                  toast(since ? `Your change was saved, but someone has changed ${saved.name} since.` : `Saved ${saved.name}${late}.`);
                  void reload(saved.id);
                  onChanged();
                }}
              />
            </section>
          ) : (
            <>
              <RecordForm
                key={product.id}
                product={product}
                dataSetId={detail.dataSetId}
                onStale={() => reload(product.id)}
                isCurrent={isCurrent}
                onRecorded={(result, recordedIn) => {
                  show(result.product, recordedIn);
                  void reload(result.product.id);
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
