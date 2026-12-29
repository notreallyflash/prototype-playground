"use client";

import { ArrowUpDownIcon, PinIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PRESET_GROUPS } from "./data.mjs";
import { curveName, findPreset } from "./easing.mjs";
import type { Bezier } from "./types";

type CompareControlProps = {
  curve: Bezier;
  compared: Bezier | null;
  onCompare: (curve: Bezier | null) => void;
  onSwap: () => void;
};

const NONE = "none";
const PINNED = "pinned";

/** The second curve: a preset, or the current curve kept as it is now. */
export function CompareControl({ curve, compared, onCompare, onSwap }: CompareControlProps) {
  const presets = PRESET_GROUPS.flatMap((group) => group.presets);
  const value = compared ? (findPreset(compared)?.id ?? PINNED) : NONE;

  return (
    <div className="flex flex-col gap-2">
      <select
        aria-label="Compare with"
        value={value}
        onChange={(event) => onCompare(presets.find((p) => p.id === event.target.value)?.curve ?? null)}
        className="h-11 w-full rounded-lg border bg-card px-3 text-base transition-colors hover:bg-muted active:bg-muted lg:text-sm"
      >
        <option value={NONE}>Nothing</option>
        {value === PINNED && <option value={PINNED}>The curve you kept</option>}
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
          Keep this one
        </Button>
        <Button variant="outline" className="h-11" disabled={!compared} onClick={onSwap}>
          <ArrowUpDownIcon />
          Swap
        </Button>
      </div>
      <p className="text-xs text-pretty text-muted-foreground">Keep this one, then change it: both move side by side.</p>
    </div>
  );
}
