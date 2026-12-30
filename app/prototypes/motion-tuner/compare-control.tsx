"use client";

import { ArrowUpDownIcon, PinIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PRESET_GROUPS } from "./data.mjs";
import { curveName, describeDifference, findPreset, sameCurve, savedName } from "./easing.mjs";
import type { Bezier, SavedCurve } from "./types";

type CompareControlProps = {
  curve: Bezier;
  compared: Bezier | null;
  saved: SavedCurve[];
  onCompare: (curve: Bezier | null) => void;
  onSwap: () => void;
};

const NONE = "none";
const PINNED = "pinned";

/** A saved curve's value in the list. */
const idOf = (one: SavedCurve) => `saved-${one.id}`;

/** The second curve: a preset, a saved one, or a copy of the current curve as it is now. */
export function CompareControl({ curve, compared, saved, onCompare, onSwap }: CompareControlProps) {
  const presets = PRESET_GROUPS.flatMap((group) => group.presets);
  const own = compared && saved.find((one) => sameCurve(one.curve, compared));
  const value = compared ? (findPreset(compared)?.id ?? (own ? idOf(own) : PINNED)) : NONE;
  const curveOf = (id: string) => (presets.find((p) => p.id === id) ?? saved.find((one) => idOf(one) === id))?.curve ?? null;

  return (
    <div className="flex flex-col gap-2">
      <select
        aria-label="Compare with"
        value={value}
        onChange={(event) => onCompare(curveOf(event.target.value))}
        className="h-11 w-full rounded-lg border bg-card px-3 text-base transition-colors hover:bg-muted active:bg-muted lg:text-sm"
      >
        <option value={NONE}>Nothing</option>
        {value === PINNED && <option value={PINNED}>Pinned curve</option>}
        {saved.length > 0 && (
          <optgroup label="Your curves">
            {saved.map((one) => (
              <option key={one.id} value={idOf(one)}>
                {savedName(one)}
              </option>
            ))}
          </optgroup>
        )}
        {PRESET_GROUPS.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.presets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {curveName(preset.curve)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11" onClick={() => onCompare(curve)}>
          <PinIcon />
          Pin this one
        </Button>
        <Button variant="outline" className="h-11" disabled={!compared} onClick={onSwap}>
          <ArrowUpDownIcon />
          Swap
        </Button>
      </div>
      {/* The graph says the difference too, but not while a phone's controls are open. */}
      <p className={cn("text-xs text-pretty text-muted-foreground", compared && "lg:hidden")}>
        {compared ? describeDifference(curve, compared) : "Pin a copy of this curve, then change it: both move side by side."}
      </p>
    </div>
  );
}
