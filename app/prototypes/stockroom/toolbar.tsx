"use client";

import { ChevronDownIcon, SearchIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SORT_LABELS } from "./data.mjs";
import { DEFAULT_DIR, SORT_KEYS } from "./query.mjs";
import type { CategoryView, Query, StatusFilter } from "./types.mjs";

type ToolbarProps = {
  query: Query;
  search: string;
  categories: CategoryView[];
  /** How many products each status filter has, before any other filter. */
  counts: Record<string, number> | null;
  onSearch: (value: string) => void;
  /** Only what changes. */
  onChange: (change: Partial<Query>) => void;
  /** Shown after the selects: Add product and Manage categories (stage 6). */
  actions?: ReactNode;
  /** Opens the categories sheet, from the foot of the category select (plan §7). */
  onManageCategories?: () => void;
};

const selectClass =
  "h-11 w-full appearance-none rounded-xl border border-input bg-card pr-9 pl-3 text-base transition-colors hover:border-[color-mix(in_oklch,var(--foreground)_35%,var(--border))] sm:text-sm";

/** A native select (Base UI's Select needs tw-animate-css, which isn't installed). */
export function NativeSelect({ label, className, children, ...props }: React.ComponentProps<"select"> & { label: string }) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <select aria-label={label} className={selectClass} {...props}>
        {children}
      </select>
      <ChevronDownIcon aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

const CHIPS: { label: string; status: StatusFilter[] }[] = [
  { label: "All", status: [] },
  { label: "Low", status: ["low"] },
  { label: "Out", status: ["out"] },
];

export function Toolbar({ query, search, categories, counts, onSearch, onChange, actions, onManageCategories }: ToolbarProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search by name or SKU"
            placeholder="Search name or SKU"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            className="h-11 rounded-xl pl-9 text-base sm:text-sm"
          />
        </div>
        {actions}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filter by status" className="flex w-full gap-2 md:mr-auto md:w-auto">
          {CHIPS.map((chip) => {
            const active = chip.status.length === 0 ? query.status.length === 0 : query.status.length === 1 && query.status[0] === chip.status[0];
            const partly = chip.status.length === 1 && query.status.length === 2;
            return (
              <button
                key={chip.label}
                type="button"
                aria-pressed={active || partly}
                onClick={() => onChange({ status: chip.status })}
                className={cn(
                  "annotation min-h-11 rounded-full border px-4 text-[0.8rem] transition-[border-color,color,box-shadow] duration-200 ease-out-quart",
                  active || partly
                    ? "border-signal text-foreground shadow-[inset_0_0_0_1px_var(--signal)]"
                    : "border-border text-muted-foreground hover:border-[color-mix(in_oklch,var(--signal)_60%,var(--border))] hover:text-foreground active:border-[color-mix(in_oklch,var(--signal)_60%,var(--border))] active:text-foreground",
                )}
              >
                {chip.label}
                {counts && (
                  <>
                    {" "}
                    <span className="text-muted-foreground">{counts[chip.label]}</span>
                    <span className="sr-only"> {counts[chip.label] === 1 ? "product" : "products"}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
        <NativeSelect
          label="Category"
          className="w-[calc(50%-0.25rem)] sm:w-48"
          value={query.category ?? ""}
          onChange={(e) => {
            if (e.target.value === "__manage") {
              onManageCategories?.();
              return;
            }
            onChange({ category: e.target.value || null });
          }}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          {onManageCategories && (
            <>
              <hr />
              <option value="__manage">Manage categories…</option>
            </>
          )}
        </NativeSelect>
        <NativeSelect
          label="Sort by"
          className="w-[calc(50%-0.25rem)] sm:w-48"
          value={query.sort}
          onChange={(e) => {
            const sort = SORT_KEYS.find((k) => k === e.target.value) ?? "name";
            onChange({ sort, dir: DEFAULT_DIR[sort] });
          }}
        >
          {SORT_KEYS.map((key) => (
            <option key={key} value={key}>
              Sort: {SORT_LABELS[key]}
            </option>
          ))}
        </NativeSelect>
      </div>
    </div>
  );
}
