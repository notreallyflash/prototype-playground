import { SliderControl } from "@/components/control-panel/slider-control";
import { CORNER_RANGE, PARTS, clipPath, cornerRadius, hasCorner } from "@/components/nightwire/look.mjs";
import type { Look, Part, PartId } from "@/components/nightwire/look.mjs";
import { cn } from "@/lib/utils";
import { PART_LABELS, SHAPE_LABELS, pixels } from "./data";
import { PickButton } from "./pick-button";

const PART_IDS = Object.keys(PART_LABELS) as PartId[];

type ComponentControlsProps = {
  parts: Look["parts"];
  selected: PartId;
  onSelect: (part: PartId) => void;
  onChange: (parts: Look["parts"]) => void;
};

/** Choose a component, then its shape, corner size and height. */
export function ComponentControls({ parts, selected, onSelect, onChange }: ComponentControlsProps) {
  const part = parts[selected];
  const { shapes, size } = PARTS[selected];
  const cornered = hasCorner(part.shape);
  const set = (change: Partial<Part>) => onChange({ ...parts, [selected]: { ...part, ...change } });

  return (
    <>
      <section className="flex flex-col gap-2">
        <h2 className="text-sm text-muted-foreground">Component</h2>
        <div role="group" aria-label="Component" className="grid grid-cols-2 gap-2">
          {PART_IDS.map((id) => (
            <PickButton key={id} selected={id === selected} onClick={() => onSelect(id)}>{PART_LABELS[id]}</PickButton>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-sm text-muted-foreground">Shape of {PART_LABELS[selected].toLowerCase()}</h2>
        <div role="group" aria-label="Shape" className="grid grid-cols-3 gap-2">
          {shapes.map((shape) => (
            <PickButton
              key={shape}
              selected={shape === part.shape}
              onClick={() => set({ shape })}
              className="flex flex-col items-center gap-2 px-1 py-2.5 text-center text-xs"
            >
              <span
                aria-hidden
                className={cn("h-5 bg-foreground", shape === "triangle" ? "w-6" : "w-10")}
                style={{ clipPath: clipPath(shape, 7), borderRadius: cornerRadius(shape, 6) }}
              />
              {SHAPE_LABELS[shape]}
            </PickButton>
          ))}
        </div>
        <SliderControl label="Height" value={part.size} {...size} format={pixels} onChange={(value) => set({ size: value })} />
        {/* Closed for shapes without an adjustable corner. */}
        <div
          inert={!cornered}
          className={cn(
            "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
            cornered ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <SliderControl label="Corner size" value={part.corner} {...CORNER_RANGE} format={pixels} onChange={(corner) => set({ corner })} />
          </div>
        </div>
      </section>
    </>
  );
}
