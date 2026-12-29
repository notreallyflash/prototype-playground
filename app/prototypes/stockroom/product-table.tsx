"use client";

import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { SORT_LABELS } from "./data.mjs";
import { formatMoney, formatNumber, formatQuantity } from "./format.mjs";
import { DEFAULT_DIR } from "./query.mjs";
import { StatusMark } from "./status";
import type { CategoryView, ProductView, Query, SortKey } from "./types.mjs";

type ListProps = {
  products: ProductView[];
  categories: CategoryView[];
  query: Query;
  onSort: (sort: SortKey) => void;
  onOpen: (id: string) => void;
};

export function daysLeftText(p: ProductView) {
  if (p.daysLeft === null) return "No recent use";
  return p.daysLeft === 1 ? "1 day" : `${formatNumber(p.daysLeft)} days`;
}

/** A link that opens the product's sheet; a plain click stays on the page. */
export function ProductLink({ product, onOpen, className, children }: { product: ProductView; onOpen: (id: string) => void; className?: string; children: React.ReactNode }) {
  return (
    <a
      href={`?product=${encodeURIComponent(product.id)}`}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        onOpen(product.id);
      }}
    >
      {children}
    </a>
  );
}

function SortHeader({ label, sort, query, onSort, align = "left", className = "" }: { label: string; sort: SortKey; query: Query; onSort: (s: SortKey) => void; align?: "left" | "right"; className?: string }) {
  const active = query.sort === sort;
  return (
    <th scope="col" aria-sort={active ? (query.dir === "asc" ? "ascending" : "descending") : undefined} className={`${align === "right" ? "text-right" : "text-left"} ${className}`}>
      <button
        type="button"
        // The second half of a double click would turn the order round again.
        onClick={(event) => event.detail !== 2 && onSort(sort)}
        className={`inline-flex min-h-11 items-center gap-1 rounded-md px-1 font-medium transition-colors hover:text-foreground active:text-foreground ${active ? "text-foreground" : "text-muted-foreground"}`}
      >
        {label}
        {active && (query.dir === "asc" ? <ArrowUpIcon aria-hidden className="size-3.5" /> : <ArrowDownIcon aria-hidden className="size-3.5" />)}
      </button>
    </th>
  );
}

/** From md: up. Rows are links to the product's sheet. */
export function ProductTable({ products, categories, query, onSort, onOpen }: ListProps) {
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const direction = query.dir === DEFAULT_DIR[query.sort] ? "" : ", reversed";
  return (
    <table className="w-full border-separate border-spacing-0 text-sm">
      <caption className="sr-only">
        Products, sorted by {SORT_LABELS[query.sort].toLowerCase()}
        {direction}. Select a product to see its history and record a change.
      </caption>
      <thead className="annotation text-muted-foreground">
        <tr className="[&>th]:border-b [&>th]:px-2 [&>th]:pb-1 [&>th]:font-normal">
          <SortHeader label="Product" sort="name" query={query} onSort={onSort} />
          <th scope="col" className="hidden text-left lg:table-cell">
            Category
          </th>
          <th scope="col" className="text-left">
            Status
          </th>
          <SortHeader label="Level" sort="level" query={query} onSort={onSort} align="right" />
          <SortHeader label="Days left" sort="days" query={query} onSort={onSort} align="right" />
          <th scope="col" className="text-right">
            Reorder
          </th>
          <SortHeader label="Value" sort="value" query={query} onSort={onSort} align="right" className="hidden lg:table-cell" />
        </tr>
      </thead>
      <tbody>
        {products.map((p) => (
          <tr
            key={p.id}
            style={{ viewTransitionName: `stock-row-${p.id}` }}
            className="relative transition-colors duration-200 ease-out-quart hover:bg-muted/55 active:bg-muted/55 [&>td]:border-b [&>td]:px-2 [&>td]:py-1.5"
          >
            <td className="max-w-0 w-full">
              {/* The whole row opens the product; the link itself is a 44px target too. */}
              <ProductLink product={p} onOpen={onOpen} className="flex min-h-11 flex-col justify-center after:absolute after:inset-0 after:content-['']">
                <span className="truncate font-medium">{p.name}</span>
                <span className="annotation truncate text-muted-foreground">{p.sku}</span>
              </ProductLink>
            </td>
            <td className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">{categoryName.get(p.categoryId) ?? "–"}</td>
            <td>
              <StatusMark status={p.status} />
            </td>
            <td className="annotation text-right text-sm whitespace-nowrap">{formatQuantity(p.level, p.unit)}</td>
            <td className="annotation text-right text-sm whitespace-nowrap text-muted-foreground">{daysLeftText(p)}</td>
            <td className="annotation text-right text-sm whitespace-nowrap">
              {p.suggestedReorder > 0 ? formatQuantity(p.suggestedReorder, p.unit) : <span className="text-muted-foreground">–</span>}
            </td>
            <td className="annotation hidden text-right text-sm whitespace-nowrap text-muted-foreground lg:table-cell">{formatMoney(p.stockValue, { whole: true })}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Below md: one card per product, with the same data and the same target. */
export function ProductCards({ products, onOpen }: Pick<ListProps, "products" | "onOpen">) {
  return (
    <ul className="flex flex-col gap-2">
      {products.map((p) => (
        <li key={p.id} style={{ viewTransitionName: `stock-card-${p.id}` }}>
          <ProductLink
            product={p}
            onOpen={onOpen}
            className="flex min-h-11 flex-col gap-2 rounded-xl border bg-card p-3 transition-colors duration-200 ease-out-quart hover:bg-muted/55 active:bg-muted/55"
          >
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate font-medium">{p.name}</span>
              <span className="annotation shrink-0 text-sm">{formatQuantity(p.level, p.unit)}</span>
            </span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="annotation text-muted-foreground">{p.sku}</span>
              <StatusMark status={p.status} />
              <span className="annotation text-muted-foreground">{daysLeftText(p)}</span>
              {p.suggestedReorder > 0 && <span className="annotation">Reorder {formatQuantity(p.suggestedReorder, p.unit)}</span>}
            </span>
          </ProductLink>
        </li>
      ))}
    </ul>
  );
}
