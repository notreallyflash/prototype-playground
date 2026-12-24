import { cn } from "@/lib/utils";
import { PRIORITY_LABELS } from "./labels";
import type { Priority } from "./types.mjs";

const LEVEL: Record<Priority, number> = { high: 3, medium: 2, low: 1 };
const HEIGHTS = ["h-1.5", "h-2.5", "h-3.5"];

/** Priority as signal bars: the number of bars says it, not the colour. */
export function PriorityMark({ priority }: { priority: Priority }) {
  return (
    <span className="inline-flex items-end gap-0.5">
      {HEIGHTS.map((height, index) => (
        <span
          key={height}
          aria-hidden
          className={cn(
            "w-1 forced-color-adjust-none",
            height,
            index < LEVEL[priority] ? "bg-foreground forced-colors:bg-[CanvasText]" : "bg-border forced-colors:bg-[Canvas]",
          )}
        />
      ))}
      <span className="sr-only">{PRIORITY_LABELS[priority]} priority</span>
    </span>
  );
}
