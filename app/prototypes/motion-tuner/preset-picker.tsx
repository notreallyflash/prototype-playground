import { cn } from "@/lib/utils";
import { PRESETS } from "./data";
import type { EasingPreset } from "./types";

type PresetPickerProps = {
  activeId: string | undefined;
  onPick: (preset: EasingPreset) => void;
};

export function PresetPicker({ activeId, onPick }: PresetPickerProps) {
  return (
    <div role="group" aria-label="Easing presets" className="grid grid-cols-2 gap-2">
      {PRESETS.map((preset) => {
        const active = preset.id === activeId;
        return (
          <button
            key={preset.id}
            type="button"
            aria-pressed={active}
            onClick={() => onPick(preset)}
            className={cn(
              "min-h-11 rounded-lg border px-3 text-left text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              active
                ? "border-transparent bg-primary text-primary-foreground"
                : "border-border hover:bg-muted active:bg-muted",
            )}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}
