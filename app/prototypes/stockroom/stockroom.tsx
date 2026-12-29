"use client";

import { PlusIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CategoriesSheet } from "./categories-sheet";
import { DataNotice } from "./data-notice";
import { NEW_PRODUCT_KEY } from "./drafts.mjs";
import { formatNumber } from "./format.mjs";
import { endTransition, withViewTransition } from "./list-transition";
import { MissedNotices } from "./missed";
import { Overview } from "./overview";
import { LIST_HEADING, Panel } from "./panel";
import { ProductForm } from "./product-form";
import { ProductSheet } from "./product-sheet";
import { ProductCards, ProductTable } from "./product-table";
import { applyQuery, DEFAULT_DIR, DEFAULT_QUERY, isFiltered, knownCategory } from "./query.mjs";
import { EmptyState, ListSkeleton, LoadError, SignedOut } from "./states";
import styles from "./stockroom.module.css";
import { ToastProvider, useToast } from "./toast";
import { Toolbar } from "./toolbar";
import type { SortKey } from "./types.mjs";
import { useKeptFocus } from "./use-kept-focus";
import { useListQuery, useOpenProduct, type Change } from "./use-list-query";
import { usePressGuard } from "./use-press-guard";
import { useStock } from "./use-stock";

export function Stockroom() {
  return (
    <ToastProvider>
      <StockroomList />
    </ToastProvider>
  );
}

function StockroomList() {
  usePressGuard();
  const page = useRef<HTMLDivElement>(null);
  useKeptFocus(page);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add(styles.live);
    return () => root.classList.remove(styles.live);
  }, []);
  const stock = useStock();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(false);
  const [asked, setQuery] = useListQuery();
  const query = stock.data ? knownCategory(asked, stock.data.categories) : asked;
  // Out of the address too, or a category made later could match it.
  useEffect(() => {
    if (query !== asked) setQuery(query);
  }, [query, asked, setQuery]);
  // The search box updates at once; the list follows inside the transition.
  const [search, setSearch] = useState(query.q);
  const { open, openProduct, closeProduct } = useOpenProduct();
  // What opened the sheet, so focus goes back to it on close.
  const opener = useRef<HTMLElement | null>(null);
  const from = () => {
    endTransition();
    opener.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
  };
  const openFrom = (id: string) => {
    from();
    openProduct(id);
  };
  const openAdd = () => {
    from();
    setAdding(true);
  };
  const openCategories = () => {
    from();
    setManaging(true);
  };

  const change = (next: Change) => withViewTransition(() => setQuery(next));
  const products = stock.data ? applyQuery(stock.data.products, query) : [];
  const total = stock.data?.products.length ?? 0;
  const clear = () => {
    setSearch("");
    change(({ sort, dir }) => ({ ...DEFAULT_QUERY, sort, dir }));
  };
  const sortBy = (sort: SortKey) =>
    change((now) => ({
      sort,
      dir: now.sort === sort ? (now.dir === "asc" ? "desc" : "asc") : DEFAULT_DIR[sort],
    }));
  const signedOut = stock.error?.status === 401;
  const having = (status: string) => stock.data?.products.filter((p) => p.status === status).length ?? 0;
  const counts = stock.data && { All: total, Low: having("low"), Out: having("out") };

  const canAdd = !!stock.data && stock.data.categories.length > 0;
  const addButton = (
    <Button variant="outline" className="h-11 min-w-11 shrink-0 rounded-xl px-3 sm:px-4" onClick={openAdd} disabled={!canAdd}>
      <PlusIcon aria-hidden />
      <span className="sr-only sm:not-sr-only">Add product</span>
    </Button>
  );

  return (
    <div ref={page} className="flex flex-col gap-6">
      <DataNotice dataSetId={stock.data?.dataSetId} onReset={() => void stock.reload()} />

      {stock.data && <MissedNotices dataSetId={stock.data.dataSetId} onProduct={openFrom} onAdd={openAdd} onCategories={openCategories} />}

      <Overview
        overview={stock.data?.overview ?? null}
        products={stock.data?.products ?? []}
        showingAttention={query.status.length === 2 && !query.category && !query.q.trim()}
        // All of them, whatever was filtered before, so the list matches the
        // figure. The most urgent first: what is out, then what runs out soonest.
        onAttention={() => {
          setSearch("");
          change({ ...DEFAULT_QUERY, status: ["low", "out"], sort: "days", dir: DEFAULT_DIR.days });
        }}
        onValue={() => change({ sort: "value", dir: "desc" })}
        onRecent={() => change({ sort: "recent", dir: "desc" })}
      />

      <section aria-labelledby={LIST_HEADING} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id={LIST_HEADING} tabIndex={-1} className="font-display text-2xl leading-none font-[650]">
            Products
          </h2>
          {stock.data && (
            <p className="annotation text-muted-foreground" aria-live="polite">
              {products.length === total ? `${formatNumber(total)} products` : `${formatNumber(products.length)} of ${formatNumber(total)} products`}
            </p>
          )}
        </div>

        <Toolbar
          query={query}
          search={search}
          categories={stock.data?.categories ?? []}
          counts={counts}
          onSearch={(value) => {
            setSearch(value);
            change({ q: value });
          }}
          onChange={change}
          actions={addButton}
          onManageCategories={stock.data ? openCategories : undefined}
        />

        {signedOut ? <SignedOut /> : stock.error && <LoadError message={stock.error.message} onRetry={() => void stock.reload()} retrying={stock.loading} />}

        <div aria-busy={stock.loading && !stock.data}>
          {!stock.data ? (
            stock.loading ? (
              <ListSkeleton />
            ) : null
          ) : total === 0 ? (
            <EmptyState message="No products yet.">
              <Button variant="outline" className="h-11 rounded-xl" onClick={openAdd} disabled={!canAdd}>
                Add product
              </Button>
            </EmptyState>
          ) : products.length === 0 ? (
            <EmptyState message="No matches.">
              {isFiltered(query) && (
                <button
                  type="button"
                  onClick={clear}
                  className="min-h-11 rounded-lg px-3 text-sm font-medium text-foreground underline-offset-4 hover:underline active:underline"
                >
                  Clear filters
                </button>
              )}
            </EmptyState>
          ) : (
            <>
              <div className="hidden md:block">
                <ProductTable products={products} categories={stock.data.categories} query={query} onSort={sortBy} onOpen={openFrom} />
              </div>
              <div className="md:hidden">
                <ProductCards products={products} sort={query.sort} onOpen={openFrom} />
              </div>
            </>
          )}
        </div>
      </section>

      <ProductSheet
        productId={open}
        dataSetId={stock.data?.dataSetId}
        isCurrent={stock.isCurrent}
        categories={stock.data?.categories ?? []}
        returnFocus={opener}
        onClose={closeProduct}
        onChanged={() => void stock.reload()}
        onLoaded={stock.catchUp}
      />

      <Panel open={adding} returnFocus={opener} onClose={() => setAdding(false)} title="Add product">
        {stock.data && (
          <ProductForm
            product={null}
            categories={stock.data.categories}
            dataSetId={stock.data.dataSetId}
            draftKey={NEW_PRODUCT_KEY}
            onStale={async () => ((await stock.reload()) ? { product: null } : null)}
            onClose={() => setAdding(false)}
            onSaved={(product, { mine, replayed, dataSetId, unrecorded }) => {
              // A form begun since the one that was sent stays open.
              if (mine) setAdding(false);
              const late = !stock.isCurrent(dataSetId) ? ", but the demo data has been reset since" : mine ? "" : " before you cancelled";
              toast(`${replayed ? "Already added" : "Added"} ${product.name}${late}.${unrecorded.length > 0 ? ` Not added: ${unrecorded.join(", ")}.` : ""}`);
              void stock.reload();
            }}
          />
        )}
      </Panel>

      {stock.data && (
        <CategoriesSheet
          open={managing}
          returnFocus={opener}
          categories={stock.data.categories}
          dataSetId={stock.data.dataSetId}
          isCurrent={stock.isCurrent}
          onClose={() => setManaging(false)}
          onChanged={(saved) => {
            if (saved) stock.showCategory(saved);
            void stock.reload();
          }}
        />
      )}
    </div>
  );
}
