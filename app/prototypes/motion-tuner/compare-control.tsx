"use client";

import { ArrowUpDownIcon, PinIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PRESET_GROUPS } from "./data.mjs";
import { findPreset } from "./easing.mjs";
import type { Bezier } from "./types";

type CompareControlProps = {
  curve: Bezier;
  compared: Bezier | null;
  onCompare: (curve: Bezier | null) => void;
  onSwap: () => void;
};

const NONE = "none";
const PINNED = "pinned";

/** The second curve: a preset, or the current curve pinned as it is now. */
export function CompareControl({ curve, compared, onCompare, onSwap }: CompareControlProps) {
  const presets = PRESET_GROUPS.flatMap((group) => group.presets);
  const value = compared ? (findPreset(compared)?.id ?? PINNED) : NONE;

  return (
    <div className="flex flex-col gap-2">
      <select
        aria-label="Compare with"
        value={value}
        onChange={(event) => onCompare(presets.find((p) => p.id === event.target.value)?.curve ?? null)}
        className="h-11 w-full rounded-lg border bg-card px-3 text-base transition-colors hover:bg-muted active:bg-muted sm:text-sm"
      >
        <option value={NONE}>Nothing</option>
        {value === PINNED && <option value={PINNED}>Custom (pinned)</option>}
        {PRESET_GROUPS.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.presets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11" onClick={() => onCompare(curve)}>
          <PinIcon />
          Pin current
        </Button>
        <Button variant="outline" className="h-11" disabled={!compared} onClick={onSwap}>
          <ArrowUpDownIcon />
          Swap
        </Button>
      </div>
    </div>
  );
}
