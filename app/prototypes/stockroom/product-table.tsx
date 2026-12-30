"use client";

import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, ChevronsUpDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { SORT_LABELS } from "./data.mjs";
import { formatDayTime, formatMoney, formatNumber, formatQuantity, unitWord } from "./format.mjs";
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

/** A number with its unit in a column of its own, so numbers line up down the table. */
function Quantity({ value, product, className }: { value: number; product: ProductView; className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline justify-end gap-1.5", className)}>
      <span>{formatNumber(value)}</span>{" "}
      <span className="w-11 text-left font-sans text-xs font-normal text-muted-foreground">{unitWord(value, product.unit)}</span>
    </span>
  );
}

/** Puts a heading over the numbers, not the units: a cell's padding, the unit's width and the gap. */
const OVER_NUMBERS = "pr-15.5!";

/**
 * Each column's share from lg: up, so a wider table opens every column a
 * little instead of only the names. The rest is the chevron's. Below lg: the
 * name takes what the others leave.
 */
const SHARE = {
  product: "lg:w-[30%]",
  category: "lg:w-[11.5%]",
  status: "lg:w-[10.5%]",
  level: "lg:w-[13.5%]",
  days: "lg:w-[12.5%]",
  reorder: "lg:w-[13%]",
  value: "lg:w-[8%]",
};

/** The SKU, and when it last moved while the list is sorted by that. */
const reference = (p: ProductView, sort: SortKey) => (sort === "recent" && p.lastMovementAt ? `${p.sku} · ${formatDayTime(p.lastMovementAt)}` : p.sku);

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
        className={`inline-flex min-h-11 items-center gap-1 rounded-md font-medium transition-colors hover:text-foreground active:text-foreground ${active ? "text-foreground" : "text-muted-foreground"}`}
      >
        {label}
        {!active ? (
          <ChevronsUpDownIcon aria-hidden className="size-3" />
        ) : query.dir === "asc" ? (
          <ArrowUpIcon aria-hidden className="size-3" />
        ) : (
          <ArrowDownIcon aria-hidden className="size-3" />
        )}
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
      {/* Stays below Trail's header: far down, a bare number doesn't say whether it is the level or the reorder. */}
      <thead className="sticky top-(--trail-header) z-10 bg-background text-xs text-muted-foreground">
        <tr className="[&>th]:border-b [&>th]:px-3 [&>th]:font-medium [&>th]:whitespace-nowrap">
          <SortHeader label="Product" sort="name" query={query} onSort={onSort} className={SHARE.product} />
          <th scope="col" className={cn("hidden text-left lg:table-cell", SHARE.category)}>
            Category
          </th>
          <th scope="col" className={cn("text-left", SHARE.status)}>
            Status
          </th>
          <SortHeader label="Level" sort="level" query={query} onSort={onSort} align="right" className={cn(OVER_NUMBERS, SHARE.level)} />
          <SortHeader label="Days left" sort="days" query={query} onSort={onSort} align="right" className={SHARE.days} />
          <th scope="col" className={cn("text-right", OVER_NUMBERS, SHARE.reorder)}>
            Reorder
          </th>
          <SortHeader label="Value (KWD)" sort="value" query={query} onSort={onSort} align="right" className={cn("hidden lg:table-cell", SHARE.value)} />
          <td className="border-b" />
        </tr>
      </thead>
      <tbody>
        {products.map((p) => (
          <tr
            key={p.id}
            style={{ viewTransitionName: `stock-row-${p.id}` }}
            className="group relative transition-colors duration-200 ease-out-quart hover:bg-muted/55 active:bg-muted/55 [&>td]:border-b [&>td]:px-3 [&>td]:py-1.5"
          >
            <td className={cn("max-w-0 w-full", SHARE.product)}>
              {/* The whole row opens the product; the link itself is a 44px target too. */}
              <ProductLink product={p} onOpen={onOpen} className="flex min-h-11 flex-col justify-center after:absolute after:inset-0 after:content-['']">
                <span className="truncate text-[0.9375rem] font-medium underline-offset-4 group-hover:underline group-active:underline">{p.name}</span>
                <span className="annotation truncate text-muted-foreground">{reference(p, query.sort)}</span>
              </ProductLink>
            </td>
            <td className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">{categoryName.get(p.categoryId) ?? "–"}</td>
            <td>
              <StatusMark status={p.status} />
            </td>
            <td className="annotation text-right text-sm whitespace-nowrap">
              <Quantity value={p.level} product={p} className="font-medium" />
              {p.status !== "in-stock" && <span className="block pr-12.5 font-sans text-xs text-muted-foreground">min {formatNumber(p.reorderPoint)}</span>}
            </td>
            <td className={cn("text-right whitespace-nowrap tabular-nums", p.status === "in-stock" ? "text-muted-foreground" : "font-medium")}>{daysLeftText(p)}</td>
            <td className="annotation text-right text-sm whitespace-nowrap">
              {p.suggestedReorder > 0 ? <Quantity value={p.suggestedReorder} product={p} className="font-medium" /> : <span className="sr-only">None needed</span>}
            </td>
            <td className="annotation hidden text-right text-sm whitespace-nowrap text-muted-foreground lg:table-cell">{formatMoney(p.stockValue, { code: false })}</td>
            <td className="w-0">
              <ChevronRightIcon aria-hidden className="-ml-2 size-4 text-muted-foreground transition-transform duration-200 ease-out-quart group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Below md: one card per product, with the same data and the same target. */
export function ProductCards({ products, sort, onOpen }: Pick<ListProps, "products" | "onOpen"> & { sort: SortKey }) {
  return (
    <ul className="flex flex-col gap-2">
      {products.map((p) => (
        <li key={p.id} style={{ viewTransitionName: `stock-card-${p.id}` }}>
          <ProductLink
            product={p}
            onOpen={onOpen}
            className="flex min-h-11 flex-col gap-2.5 rounded-xl border bg-card p-3 transition-colors duration-200 ease-out-quart hover:bg-muted/55 active:bg-muted/55"
          >
            <span className="flex items-start justify-between gap-3">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate font-medium">{p.name}</span>
                <span className="font-mono text-xs leading-4 text-muted-foreground">{reference(p, sort)}</span>
              </span>
              <span className="annotation shrink-0 pt-0.5 text-base font-medium">{formatQuantity(p.level, p.unit)}</span>
            </span>
            <span className="flex items-center gap-3 text-sm">
              <StatusMark status={p.status} className="ml-0" />
              <span className={p.status === "in-stock" ? "text-muted-foreground" : ""}>
                {daysLeftText(p)}
                {p.daysLeft !== null && " left"}
              </span>
              {p.suggestedReorder > 0 && <span className="ml-auto font-medium">Reorder {formatQuantity(p.suggestedReorder, p.unit)}</span>}
            </span>
          </ProductLink>
        </li>
      ))}
    </ul>
  );
}
