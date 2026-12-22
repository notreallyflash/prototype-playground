"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { formatNumber } from "./format.mjs";
import { Overview } from "./overview";
import { ProductSheet } from "./product-sheet";
import { ProductCards, ProductTable } from "./product-table";
import { applyQuery, DEFAULT_DIR, DEFAULT_QUERY, isFiltered } from "./query.mjs";
import { EmptyState, ListSkeleton, LoadError, SignedOut } from "./states";
import { ToastProvider } from "./toast";
import { Toolbar } from "./toolbar";
import type { Query, SortKey } from "./types.mjs";
import { useListQuery, useOpenProduct } from "./use-list-query";
import { useStock } from "./use-stock";

/**
 * Applies a list change inside a view transition, so rows slide to their new
 * places instead of popping (as the gallery does). Instant where unsupported
 * or with reduced motion.
 */
function withViewTransition(update: () => void) {
  if (typeof document.startViewTransition !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  document.startViewTransition(() => flushSync(update));
}

export function Stockroom() {
  const stock = useStock();
  const [query, setQuery] = useListQuery();
  // The search box updates at once; the list follows inside the transition.
  const [search, setSearch] = useState(query.q);
  const { open, openProduct, closeProduct } = useOpenProduct();
  // The link that opened the sheet, so focus goes back to it on close.
  const opener = useRef<HTMLElement | null>(null);
  const openFrom = (id: string) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openProduct(id);
  };

  const change = (next: Query) => withViewTransition(() => setQuery(next));
  const products = stock.data ? applyQuery(stock.data.products, query) : [];
  const total = stock.data?.products.length ?? 0;
  const clear = () => {
    setSearch("");
    change({ ...DEFAULT_QUERY, sort: query.sort, dir: query.dir });
  };
  const sortBy = (sort: SortKey) => change({ ...query, sort, dir: query.sort === sort ? (query.dir === "asc" ? "desc" : "asc") : DEFAULT_DIR[sort] });
  const signedOut = stock.error?.status === 401;

  return (
    <ToastProvider>
      <div className="flex flex-col gap-6">
        <p className="annotation text-muted-foreground">Demo data, shared by everyone signed in. Resets when the server restarts.</p>

        <Overview
          overview={stock.data?.overview ?? null}
          onAttention={() => change({ ...query, status: ["low", "out"] })}
          onValue={() => change({ ...query, sort: "value", dir: "desc" })}
          onRecent={() => change({ ...query, sort: "recent", dir: "desc" })}
        />

        <section aria-labelledby="products-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="products-heading" className="font-display text-2xl leading-none font-[650]">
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
            onSearch={(value) => {
              setSearch(value);
              change({ ...query, q: value });
            }}
            onChange={change}
          />

          {signedOut ? (
            <SignedOut />
          ) : (
            stock.error && <LoadError message={stock.error.message} onRetry={() => void stock.reload()} retrying={stock.loading} />
          )}

          <div aria-busy={stock.loading && !stock.data}>
            {!stock.data ? (
              stock.loading ? <ListSkeleton /> : null
            ) : total === 0 ? (
              <EmptyState message="No products yet." />
            ) : products.length === 0 ? (
              <EmptyState message="No matches.">
                {isFiltered(query) && (
                  <button type="button" onClick={clear} className="min-h-11 rounded-lg px-3 text-sm font-medium text-foreground underline-offset-4 hover:underline active:underline">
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
                  <ProductCards products={products} onOpen={openFrom} />
                </div>
              </>
            )}
          </div>
        </section>

        <ProductSheet productId={open} categories={stock.data?.categories ?? []} returnFocus={opener} onClose={closeProduct} onChanged={() => void stock.reload()} />
      </div>
    </ToastProvider>
  );
}
