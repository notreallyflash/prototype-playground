"use client";

import { useId } from "react";
import { Slider } from "@/components/ui/slider";

type SliderControlProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
};

export function SliderControl({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format = String,
}: SliderControlProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between text-sm">
        <span id={id}>{label}</span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {format(value)}
        </span>
      </div>
      {/* The slider's own control is 44px tall (components/ui/slider), so
          a press anywhere in this row grabs or moves it, not just the 4px line. */}
      <div className="flex min-h-11 items-center">
        <Slider
          aria-labelledby={id}
          value={[value]}
          min={min}
          max={max}
          step={step}
          onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
        />
      </div>
    </div>
  );
}
