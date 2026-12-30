import { ArrowDownWideNarrowIcon, ArrowRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { formatDayTime, formatMoney, formatNumber } from "./format.mjs";
import type { Overview as OverviewData, ProductView } from "./types.mjs";

type OverviewProps = {
  overview: OverviewData | null;
  products: ProductView[];
  /** The list is showing exactly the low and out products. */
  showingAttention: boolean;
  onAttention: () => void;
  onValue: () => void;
  onRecent: () => void;
};

const CARD =
  "flex h-full min-h-11 w-full flex-col rounded-xl border bg-card p-3 text-left transition-colors duration-200 ease-out-quart hover:bg-muted/55 active:bg-muted disabled:cursor-default disabled:bg-card sm:p-4";
const VALUE = "font-display leading-none font-[650] tabular-nums";

/**
 * What needs doing first, then two quieter figures (plan §7). Each sets the
 * list's filter or sort. The signal only marks the attention list as shown.
 */
export function Overview({ overview, products, showingAttention, onAttention, onValue, onRecent }: OverviewProps) {
  const out = products.filter((p) => p.status === "out").length;
  const low = products.filter((p) => p.status === "low").length;
  const latest = products.reduce<ProductView | null>((a, p) => (p.lastMovementAt && (!a?.lastMovementAt || p.lastMovementAt > a.lastMovementAt) ? p : a), null);
  const none = overview?.attention === 0;
  return (
    <section aria-labelledby="overview-heading">
      <h2 id="overview-heading" className="sr-only">
        Overview
      </h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <li className="col-span-2 min-w-0">
          <button
            type="button"
            onClick={onAttention}
            disabled={!overview || none}
            aria-busy={!overview || undefined}
            className={cn(CARD, "gap-3", showingAttention && "border-signal shadow-[inset_0_0_0_1px_var(--signal)]")}
          >
            <span className="flex w-full items-center justify-between gap-3">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className={cn(VALUE, "text-3xl sm:text-4xl")}>{overview ? formatNumber(overview.attention) : "–"}</span>{" "}
                <span className="font-medium">need attention</span>
              </span>
              {overview && !none && (
                <span
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium",
                    showingAttention ? "text-muted-foreground" : "bg-primary text-primary-foreground",
                  )}
                >
                  {showingAttention ? "Shown below" : "Review"}
                  {!showingAttention && <ArrowRightIcon aria-hidden className="size-3.5" />}
                </span>
              )}
            </span>{" "}
            <span aria-hidden className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full">
              {out > 0 && <span className="min-w-1.5 bg-destructive" style={{ flexGrow: out }} />}
              {low > 0 && <span className="min-w-1.5 bg-foreground" style={{ flexGrow: low }} />}
              <span className="bg-muted-foreground/25" style={{ flexGrow: Math.max(products.length - out - low, products.length ? 0 : 1) }} />
            </span>
            <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {none ? (
                "Every product is above its reorder point."
              ) : (
                <>
                  <Share value={out} label="out of stock" swatch="bg-destructive" />{" "}
                  <Share value={low} label="running low" swatch="bg-foreground" />{" "}
                  <Share value={products.length - out - low} label="healthy" swatch="bg-muted-foreground/25" />
                </>
              )}
            </span>
            {!none && <span className="sr-only">. Lists them most urgent first.</span>}
          </button>
        </li>
        <Figure value={overview ? formatMoney(overview.stockValue, { code: false }) : "–"} label="in stock (KWD)" hint="Sort by value" busy={!overview} onClick={onValue}>
          Across {formatNumber(products.length)} products
        </Figure>
        <Figure value={overview ? formatNumber(overview.movementsThisWeek) : "–"} label="movements this week" hint="Sort by recent activity" busy={!overview} onClick={onRecent}>
          {latest?.lastMovementAt ? <>Latest <span className="whitespace-nowrap">{formatDayTime(latest.lastMovementAt)}</span></> : "None yet"}
        </Figure>
      </ul>
    </section>
  );
}

/** One part of the bar above it. */
function Share({ value, label, swatch }: { value: number; label: string; swatch: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden className={cn("size-2 rounded-full", swatch)} />
      <span>
        <span className="font-medium text-foreground tabular-nums">{formatNumber(value)}</span> {label}
      </span>
    </span>
  );
}

type FigureProps = {
  value: string;
  label: string;
  /** What pressing it does: the tooltip, which is also its description to a screen reader. */
  hint: string;
  busy: boolean;
  onClick: () => void;
  children: ReactNode;
};

function Figure({ value, label, hint, busy, onClick, children }: FigureProps) {
  return (
    <li className="min-w-0">
      <button type="button" onClick={onClick} disabled={busy} aria-busy={busy || undefined} title={hint} className={cn(CARD, "gap-1.5")}>
        {/* On a line of its own: an amount with fils needs a narrow card's whole width, and never loses digits. */}
        <span className={cn(VALUE, "w-full text-xl wrap-anywhere md:text-2xl")}>{value}</span>{" "}
        <span className="flex w-full items-start justify-between gap-2 text-sm leading-snug">
          {label}
          <ArrowDownWideNarrowIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </span>{" "}
        <span className="mt-auto w-full text-xs text-pretty text-muted-foreground tabular-nums">{busy ? " " : children}</span>
      </button>
    </li>
  );
}
