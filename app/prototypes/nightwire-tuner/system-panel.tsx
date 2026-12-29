import { SliderControl } from "@/components/control-panel/slider-control";
import { RANGES, sanitizeLook } from "@/components/nightwire/look.mjs";
import type { FontId, Look } from "@/components/nightwire/look.mjs";
import { CodeBlock } from "./code-block";
import { toCss } from "./css.mjs";
import { FONT_LABELS, GROUPS } from "./data";
import { LookList } from "./look-list";
import { PickButton } from "./pick-button";
import type { Doc } from "./types";
import type { Change } from "./use-design";

const FONT_IDS = Object.keys(FONT_LABELS) as FontId[];

/** The whole design: named looks, the tokens every component draws on, and the code. */
export function SystemPanel({ doc, onChange }: { doc: Doc; onChange: Change }) {
  const { look } = doc;
  const change = (part: Partial<Look>, label: string, key?: string) => onChange({ ...doc, look: sanitizeLook({ ...look, ...part }) }, label, key);
  // Written for the end of theme.module.css, where .theme is the class around everything.
  const css = toCss(doc, { prefix: ".theme", elements: false });
  return (
    <div className="flex flex-col gap-6">
      <LookList doc={doc} onChange={onChange} />
      {GROUPS.map(({ title, controls }) => (
        <section key={title} className="flex flex-col gap-2">
          <h2 className="text-sm text-muted-foreground">{title}</h2>
          {controls.map(({ key, label, format }) => (
            <SliderControl key={key} label={label} value={look[key]} {...RANGES[key]} format={format} onChange={(value) => change({ [key]: value }, label, key)} />
          ))}
        </section>
      ))}
      <section className="flex flex-col gap-2">
        <h2 className="text-sm text-muted-foreground">Typeface</h2>
        <div role="group" aria-label="Typeface" className="grid grid-cols-3 gap-2">
          {FONT_IDS.map((font) => (
            <PickButton key={font} selected={look.font === font} onClick={() => change({ font }, "Typeface")} className="px-1 text-center">
              {FONT_LABELS[font]}
            </PickButton>
          ))}
        </div>
      </section>
      <CodeBlock title="Look" code={JSON.stringify(look, null, 1)} />
      {css && <CodeBlock title="Component styles" code={css} />}
    </div>
  );
}
