import { cn } from "@/lib/utils";
import { curvePath, FEELS, sameCurve } from "./easing.mjs";
import { TabButton } from "./tab-button";
import type { Bezier } from "./types";

type FeelPickerProps = {
  curve: Bezier;
  onPick: (curve: Bezier) => void;
};

/** Where to start: six easings, named for how they feel and what they suit. */
export function FeelPicker({ curve, onPick }: FeelPickerProps) {
  return (
    <div role="group" aria-label="Pick a feel" className="grid grid-cols-2 gap-2">
      {FEELS.map((preset) => (
        <TabButton key={preset.id} pressed={sameCurve(preset.curve, curve)} onClick={() => onPick(preset.curve)} className="flex items-center gap-2.5 px-2.5 py-2 text-left">
          <svg aria-hidden viewBox="0 0 1 1" className="size-5 shrink-0 overflow-visible fill-none stroke-current">
            <path d={curvePath(preset.curve)} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="flex min-w-0 flex-col">
            <span className="font-medium text-foreground">{preset.feel.name}</span>
            <span className="text-xs text-muted-foreground">{preset.feel.use}</span>
          </span>
        </TabButton>
      ))}
    </div>
  );
}

/** The same six, by name only: one row on the stage, where the panel is folded away. */
export function FeelStrip({ curve, onPick, className }: FeelPickerProps & { className?: string }) {
  return (
    // Padded, so its edge doesn't cut the focus outline.
    <div role="group" aria-label="Pick a feel" className={cn("-m-1 flex max-w-[calc(100%+0.5rem)] shrink-0 gap-2 overflow-x-auto p-1 [scrollbar-width:none]", className)}>
      {FEELS.map((preset) => (
        <TabButton key={preset.id} pressed={sameCurve(preset.curve, curve)} onClick={() => onPick(preset.curve)} className="shrink-0 px-3.5">
          {preset.feel.name}
        </TabButton>
      ))}
    </div>
  );
}
