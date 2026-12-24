import type { Look } from "@/components/nightwire/look.mjs";
import { toVars } from "@/components/nightwire/look.mjs";
import { PRESETS } from "./data";
import type { Preset } from "./data";
import { PickButton } from "./pick-button";

const same = (a: Look, b: Look) => JSON.stringify(toVars(a)) === JSON.stringify(toVars(b));

export function PresetPicker({ look, onPick }: { look: Look; onPick: (preset: Preset) => void }) {
  return (
    <div role="group" aria-label="Presets" className="grid grid-cols-2 gap-2">
      {PRESETS.map((preset) => (
        <PickButton key={preset.id} selected={same(preset.look, look)} onClick={() => onPick(preset)}>
          {preset.label}
        </PickButton>
      ))}
    </div>
  );
}
