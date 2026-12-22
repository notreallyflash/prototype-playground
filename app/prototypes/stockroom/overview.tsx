import { formatMoney, formatNumber } from "./format.mjs";
import type { Overview as OverviewData } from "./types.mjs";

type OverviewProps = {
  overview: OverviewData | null;
  onAttention: () => void;
  onValue: () => void;
  onRecent: () => void;
};

/** Three figures (plan §7). Each sets the list's filter or sort. Plain ink, never signal-coloured. */
export function Overview({ overview, onAttention, onValue, onRecent }: OverviewProps) {
  const figures = [
    { value: overview ? formatNumber(overview.attention) : "–", label: "need attention", action: onAttention, hint: "Show low and out" },
    { value: overview ? formatMoney(overview.stockValue, { whole: true }) : "–", label: "in stock", action: onValue, hint: "Sort by value" },
    { value: overview ? formatNumber(overview.movementsThisWeek) : "–", label: "movements this week", action: onRecent, hint: "Sort by recent activity" },
  ];
  return (
    <section aria-labelledby="overview-heading">
      <h2 id="overview-heading" className="sr-only">
        Overview
      </h2>
      <ul className="grid grid-cols-3 gap-2 sm:gap-3">
        {figures.map((figure) => (
          <li key={figure.label} className="min-w-0">
            <button
              type="button"
              onClick={figure.action}
              disabled={!overview}
              aria-busy={!overview || undefined}
              title={figure.hint}
              className="flex min-h-11 w-full flex-col gap-1 rounded-xl border bg-card p-3 text-left transition-colors duration-200 ease-out-quart hover:bg-muted/55 active:bg-muted/55 disabled:cursor-default disabled:bg-card sm:p-4"
            >
              <span className="truncate font-display text-xl leading-none font-[650] tabular-nums sm:text-3xl">{figure.value}</span>
              <span className="text-xs text-muted-foreground sm:text-sm">
                {figure.label}
                <span className="sr-only">. {figure.hint}.</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
