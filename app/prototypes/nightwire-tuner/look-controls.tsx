import { SliderControl } from "@/components/control-panel/slider-control";
import { RANGES, sanitizeLook } from "@/components/nightwire/look.mjs";
import type { FontId, Look, PartId } from "@/components/nightwire/look.mjs";
import { ComponentControls } from "./component-controls";
import { FONT_LABELS, GROUPS } from "./data";
import type { Preset } from "./data";
import { ExportLook } from "./export-look";
import { PickButton } from "./pick-button";
import { PresetPicker } from "./preset-picker";

const FONT_IDS = Object.keys(FONT_LABELS) as FontId[];

type LookControlsProps = {
  look: Look;
  onChange: (look: Look) => void;
  onPreset: (preset: Preset) => void;
  selected: PartId;
  onSelect: (part: PartId) => void;
};

export function LookControls({ look, onChange, onPreset, selected, onSelect }: LookControlsProps) {
  const change = (part: Partial<Look>) => onChange(sanitizeLook({ ...look, ...part }));
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="text-sm text-muted-foreground">Presets</h2>
        <PresetPicker look={look} onPick={onPreset} />
      </section>
      <ComponentControls parts={look.parts} selected={selected} onSelect={onSelect} onChange={(parts) => change({ parts })} />
      {GROUPS.map(({ title, controls }) => (
        <section key={title} className="flex flex-col gap-2">
          <h2 className="text-sm text-muted-foreground">{title}</h2>
          {controls.map(({ key, label, format }) => (
            <SliderControl key={key} label={label} value={look[key]} {...RANGES[key]} format={format} onChange={(value) => change({ [key]: value })} />
          ))}
        </section>
      ))}
      <section className="flex flex-col gap-2">
        <h2 className="text-sm text-muted-foreground">Typeface</h2>
        <div role="group" aria-label="Typeface" className="grid grid-cols-3 gap-2">
          {FONT_IDS.map((font) => (
            <PickButton key={font} selected={look.font === font} onClick={() => change({ font })} className="px-1 text-center">
              {FONT_LABELS[font]}
            </PickButton>
          ))}
        </div>
      </section>
      <ExportLook code={JSON.stringify(look, null, 1)} />
    </div>
  );
}
