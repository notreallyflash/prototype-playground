"use client";

import { SliderControl } from "@/components/control-panel/slider-control";
import { DURATION_RANGE, X_RANGE, Y_RANGE } from "./data";
import { findPreset, setCurvePoint, snap, toCssEasing } from "./easing";
import { PresetPicker } from "./preset-picker";
import type { MotionSettings } from "./types";

const CURVE_LABELS = ["X1", "Y1", "X2", "Y2"] as const;

type MotionControlsProps = {
  settings: MotionSettings;
  onChange: (settings: MotionSettings) => void;
};

export function MotionControls({ settings, onChange }: MotionControlsProps) {
  const { duration, curve } = settings;
  const preset = findPreset(curve);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="text-sm text-muted-foreground">Easing</h2>
        <PresetPicker
          activeId={preset?.id}
          onPick={(p) => onChange({ ...settings, curve: p.curve })}
        />
      </section>

      <SliderControl
        label="Duration"
        value={duration}
        {...DURATION_RANGE}
        format={(ms) => `${ms} ms`}
        onChange={(ms) =>
          onChange({ ...settings, duration: snap(ms, DURATION_RANGE) })
        }
      />

      <section className="flex flex-col gap-2">
        <h2 className="text-sm text-muted-foreground">Curve</h2>
        {CURVE_LABELS.map((label, i) => (
          <SliderControl
            key={label}
            label={label}
            value={curve[i]}
            {...(i % 2 === 0 ? X_RANGE : Y_RANGE)}
            format={(n) => n.toFixed(2)}
            onChange={(n) =>
              onChange({ ...settings, curve: setCurvePoint(curve, i, n) })
            }
          />
        ))}
        <output className="mt-1 rounded-lg bg-muted px-3 py-2 font-mono text-xs break-all select-all">
          {toCssEasing(curve)}
        </output>
      </section>
    </div>
  );
}
