"use client";

import { useId } from "react";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { snap } from "./easing.mjs";
import { NumberField } from "./number-field";
import type { Range } from "./types";

type ValueRowProps = {
  label: string;
  hideLabel?: boolean;
  /** Two to a row on a phone: only the field, since the graph's handles do the sweeping. */
  compact?: boolean;
  value: number;
  range: Range;
  decimals?: number;
  onChange: (value: number) => void;
};

/** One value two ways: a slider for a quick sweep, a field for an exact number. */
export function ValueRow({ label, hideLabel, compact, value, range, decimals, onChange }: ValueRowProps) {
  const id = useId();
  return (
    <div className={cn("flex items-center gap-3", compact && "@min-[20.5rem]:justify-between @min-[20.5rem]:gap-1")}>
      <span id={id} className={cn("annotation w-4 shrink-0 text-muted-foreground", hideLabel && "sr-only")}>
        {label}
      </span>
      <Slider
        className={cn("min-w-0 flex-1", compact && "@min-[20.5rem]:hidden @min-[36rem]:block")}
        aria-labelledby={id}
        value={[value]}
        min={range.min}
        max={range.max}
        step={range.step}
        onValueChange={(v) => onChange(snap(Array.isArray(v) ? v[0] : v, range))}
      />
      <NumberField label={label} value={value} range={range} decimals={decimals} onChange={onChange} />
    </div>
  );
}
