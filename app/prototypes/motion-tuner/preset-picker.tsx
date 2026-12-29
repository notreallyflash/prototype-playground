import { cn } from "@/lib/utils";
import { PRESET_GROUPS } from "./data.mjs";
import { curvePath, findPreset } from "./easing.mjs";
import type { Bezier } from "./types";

type PresetPickerProps = {
  curve: Bezier;
  onPick: (curve: Bezier) => void;
};

export function PresetPicker({ curve, onPick }: PresetPickerProps) {
  const activeId = findPreset(curve)?.id;
  return (
    <div className="flex flex-col gap-4">
      {PRESET_GROUPS.map((group) => (
        <div key={group.label} role="group" aria-label={group.label} className="flex flex-col gap-2">
          <h3 className="text-xs text-muted-foreground">{group.label}</h3>
          <div className="grid grid-cols-3 gap-2">
            {group.presets.map((preset) => {
              const active = preset.id === activeId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onPick(preset.curve)}
                  className={cn(
                    "flex min-h-11 flex-col items-center gap-1.5 rounded-lg border px-1 pt-3 pb-2 text-xs transition-[color,background-color,border-color,box-shadow] duration-200 ease-out-quart hover:bg-muted active:bg-muted motion-reduce:transition-none",
                    active
                      ? "border-signal text-foreground shadow-[inset_0_0_0_1px_var(--signal)]"
                      : "border-border text-muted-foreground hover:text-foreground active:text-foreground",
                  )}
                >
                  <svg aria-hidden viewBox="0 0 1 1" className="size-6 overflow-visible fill-none stroke-current">
                    <path d={curvePath(preset.curve)} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  </svg>
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
