"use client";

import type { ReactNode } from "react";
import { CompareControl } from "./compare-control";
import { DURATION_RANGE } from "./data.mjs";
import { rangeOf, setCurvePoint } from "./easing.mjs";
import { FeelPicker } from "./feel-picker";
import { PresetPicker } from "./preset-picker";
import type { Bezier, MotionSettings } from "./types";
import { ValueRow } from "./value-row";

const POINTS = ["X1", "Y1", "X2", "Y2"];

type TunerPanelProps = {
  settings: MotionSettings;
  compared: Bezier | null;
  onChange: (settings: MotionSettings) => void;
  onCompare: (curve: Bezier | null) => void;
  onSwap: () => void;
};

export function TunerPanel({ settings, compared, onChange, onCompare, onSwap }: TunerPanelProps) {
  const { duration, curve } = settings;
  const setCurve = (next: Bezier) => onChange({ ...settings, curve: next });

  return (
    // In the mobile drawer the panel is short and scrolls by itself, so the
    // graph stays the larger of the two.
    // relative: hidden labels and slider inputs are absolute, and would
    // otherwise escape the scrolling panel and make the page itself scroll.
    <div className="@container relative -mx-1 flex flex-col gap-6 px-1 max-lg:max-h-[26dvh] max-lg:gap-4 max-lg:overflow-y-auto max-lg:overscroll-contain">
      {/* Most used first; exact work is further down. */}
      <Section title="Pick a feel">
        <FeelPicker curve={curve} onPick={setCurve} />
      </Section>
      <Section title="Duration, ms">
        <ValueRow hideLabel label="Duration" value={duration} range={DURATION_RANGE} onChange={(ms) => onChange({ ...settings, duration: ms })} />
      </Section>
      <Section title="Compare with">
        <CompareControl curve={curve} compared={compared} onCompare={onCompare} onSwap={onSwap} />
      </Section>
      <Section title="Exact curve">
        <div className="grid gap-2 @min-[20.5rem]:grid-cols-2 @min-[20.5rem]:gap-x-3">
          {POINTS.map((label, i) => (
            <ValueRow key={label} compact label={label} value={curve[i]} range={rangeOf(i)} decimals={2} onChange={(n) => setCurve(setCurvePoint(curve, i, n))} />
          ))}
        </div>
      </Section>
      <Section title="All easings">
        <PresetPicker curve={curve} onPick={setCurve} />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">{title}</h2>
      {children}
    </section>
  );
}
