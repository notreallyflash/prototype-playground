"use client";

import type { ReactNode } from "react";
import { CompareControl } from "./compare-control";
import { DURATION_RANGE } from "./data.mjs";
import { rangeOf, setCurvePoint } from "./easing.mjs";
import { FeelPicker } from "./feel-picker";
import { PresetPicker } from "./preset-picker";
import { SavedCurves } from "./saved-curves";
import type { Bezier } from "./types";
import type { Tuner } from "./use-tuner";
import { ValueRow } from "./value-row";

const POINTS = ["X1", "Y1", "X2", "Y2"];

export function TunerPanel({ tuner }: { tuner: Tuner }) {
  const { settings, compared, saved } = tuner;
  const { duration, curve } = settings;
  const setCurve = (next: Bezier) => tuner.shape({ ...settings, curve: next });

  return (
    // In the mobile drawer the panel is short and scrolls by itself, so the
    // graph stays the larger of the two.
    // relative: hidden labels and slider inputs are absolute, and would
    // otherwise escape the scrolling panel and make the page itself scroll.
    <div className="@container relative -mx-1 flex flex-col gap-6 px-1 max-lg:max-h-[26dvh] max-lg:gap-4 max-lg:overflow-y-auto max-lg:overscroll-contain">
      {/* Most used first; exact work is further down. */}
      <Section title="Pick a feel">
        <FeelPicker curve={curve} onPick={tuner.pick} />
      </Section>
      <Section title="Duration, ms">
        <ValueRow hideLabel label="Duration" value={duration} range={DURATION_RANGE} onChange={(ms) => tuner.shape({ ...settings, duration: ms })} />
      </Section>
      <Section title="Your curves">
        <SavedCurves tuner={tuner} />
      </Section>
      <Section title="Compare with">
        <CompareControl curve={curve} compared={compared} saved={saved} onCompare={tuner.compare} onSwap={tuner.swap} />
      </Section>
      <Section title="Exact curve">
        <div className="grid gap-2 @min-[20.5rem]:grid-cols-2 @min-[20.5rem]:gap-x-3">
          {POINTS.map((label, i) => (
            <ValueRow key={label} compact label={label} value={curve[i]} range={rangeOf(i)} decimals={2} onChange={(n) => setCurve(setCurvePoint(curve, i, n))} />
          ))}
        </div>
      </Section>
      <Section title="All easings">
        <PresetPicker curve={curve} onPick={tuner.pick} />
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
