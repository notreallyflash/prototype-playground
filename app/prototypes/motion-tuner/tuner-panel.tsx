"use client";

import type { ReactNode } from "react";
import { CompareControl } from "./compare-control";
import { DURATION_RANGE } from "./data.mjs";
import { rangeOf, setCurvePoint } from "./easing.mjs";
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
    // relative: hidden labels and slider inputs are absolute, and would
    // otherwise escape the scrolling panel and make the page itself scroll.
    <div className="relative flex flex-col gap-6">
      <Section title="Curve">
        {POINTS.map((label, i) => (
          <ValueRow key={label} label={label} value={curve[i]} range={rangeOf(i)} decimals={2} onChange={(n) => setCurve(setCurvePoint(curve, i, n))} />
        ))}
      </Section>
      <Section title="Duration, ms">
        <ValueRow hideLabel label="Duration" value={duration} range={DURATION_RANGE} onChange={(ms) => onChange({ ...settings, duration: ms })} />
      </Section>
      <Section title="Compare with">
        <CompareControl curve={curve} compared={compared} onCompare={onCompare} onSwap={onSwap} />
      </Section>
      <Section title="Easings">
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
