import { SliderControl } from "@/components/control-panel/slider-control";
import { Choice } from "@/components/nightwire/choice";
import { RANGES, sanitizeLook, toVars } from "@/components/nightwire/look.mjs";
import type { FontId, Look } from "@/components/nightwire/look.mjs";
import { FONT_LABELS, GROUPS } from "./data";
import { ExportCss } from "./export-css";
import { PresetPicker } from "./preset-picker";

const FONT_IDS = Object.keys(FONT_LABELS) as FontId[];

type LookControlsProps = {
  look: Look;
  onChange: (look: Look) => void;
  /** the side panel and the phone drawer both exist in the page; radio names must differ */
  id: string;
};

export function LookControls({ look, onChange, id }: LookControlsProps) {
  const css = Object.entries(toVars(look)).map(([name, value]) => `${name}: ${value};`).join("\n");
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="text-sm text-muted-foreground">Presets</h2>
        <PresetPicker look={look} onPick={onChange} />
      </section>
      {GROUPS.map(({ title, controls }) => (
        <section key={title} className="flex flex-col gap-2">
          <h2 className="text-sm text-muted-foreground">{title}</h2>
          {controls.map(({ key, label, format }) => (
            <SliderControl
              key={key}
              label={label}
              value={look[key]}
              {...RANGES[key]}
              format={format}
              onChange={(value) => onChange(sanitizeLook({ ...look, [key]: value }))}
            />
          ))}
        </section>
      ))}
      <Choice legend="Typeface" name={`${id}-font`} options={FONT_IDS} labels={FONT_LABELS} value={look.font} onChange={(font) => onChange({ ...look, font })} />
      <ExportCss css={css} />
    </div>
  );
}
