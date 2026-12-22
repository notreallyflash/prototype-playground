import { formatQuantity } from "./format.mjs";
import type { Unit } from "./types.mjs";

/**
 * The level at the end of each of the last 30 days, as a plain SVG line in
 * ink (plan §7). Described in words for screen readers.
 */
export function Sparkline({ series, unit }: { series: number[]; unit: Unit }) {
  if (series.length < 2) return null;
  const width = 300;
  const height = 56;
  const max = Math.max(1, ...series);
  const step = width / (series.length - 1);
  const y = (v: number) => height - 3 - (Math.max(0, v) / max) * (height - 6);
  const points = series.map((v, i) => `${(i * step).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const low = Math.min(...series);
  const description = `Level over the last 30 days: from ${formatQuantity(series[0], unit)} to ${formatQuantity(series[series.length - 1], unit)}, lowest ${formatQuantity(low, unit)}.`;
  return (
    <figure className="flex flex-col gap-1">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-14 w-full overflow-visible" role="img" aria-label={description}>
        <line x1="0" x2={width} y1={height - 3} y2={height - 3} className="stroke-border" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <polyline points={points} fill="none" className="stroke-foreground" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="annotation flex justify-between text-muted-foreground" aria-hidden="true">
        <span>30 days ago</span>
        <span>Today</span>
      </figcaption>
    </figure>
  );
}
