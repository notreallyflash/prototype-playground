import { toVars } from "@/components/nightwire/look.mjs";
import type { Look } from "@/components/nightwire/look.mjs";
import { cn } from "@/lib/utils";
import { PRESETS } from "./data";

const same = (a: Look, b: Look) => JSON.stringify(toVars(a)) === JSON.stringify(toVars(b));

export function PresetPicker({ look, onPick }: { look: Look; onPick: (look: Look) => void }) {
  return (
    <div role="group" aria-label="Presets" className="grid grid-cols-2 gap-2">
      {PRESETS.map((preset) => {
        const active = same(preset.look, look);
        return (
          <button
            key={preset.id}
            type="button"
            aria-pressed={active}
            onClick={() => onPick(preset.look)}
            className={cn(
              "min-h-11 rounded-lg border px-3 text-left text-sm transition-colors",
              active ? "border-signal shadow-[inset_0_0_0_1px_var(--signal)]" : "hover:bg-muted active:bg-muted",
            )}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}
