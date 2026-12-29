import { clipPath, cornerRadius } from "@/components/nightwire/look.mjs";
import type { Shape } from "@/components/nightwire/look.mjs";
import { cn } from "@/lib/utils";
import { SHAPE_LABELS } from "./data";
import { PickButton } from "./pick-button";

export function ShapeGrid({ shapes, value, onChange }: { shapes: readonly Shape[]; value: Shape | undefined; onChange: (shape: Shape) => void }) {
  return (
    <div role="group" aria-label="Shape" className="grid grid-cols-3 gap-1.5">
      {shapes.map((shape) => (
        <PickButton key={shape} selected={shape === value} onClick={() => onChange(shape)} className="flex flex-col items-center gap-1.5 px-1 py-2 text-center text-xs">
          <span
            aria-hidden
            className={cn("h-4 bg-foreground", shape === "triangle" ? "w-5" : "w-9")}
            style={{ clipPath: clipPath(shape, 6), borderRadius: cornerRadius(shape, 5) }}
          />
          {SHAPE_LABELS[shape]}
        </PickButton>
      ))}
    </div>
  );
}
