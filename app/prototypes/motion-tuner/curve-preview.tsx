import { cn } from "@/lib/utils";
import { curvePath } from "./easing";
import type { Bezier } from "./types";

// Unit square plus room above and below for y outside [0, 1].
const VIEW_BOX = "-0.15 -0.35 1.3 1.7";

export function CurvePreview({
  curve,
  className,
}: {
  curve: Bezier;
  className?: string;
}) {
  const [x1, y1, x2, y2] = curve;
  const p1 = { x: x1, y: 1 - y1 };
  const p2 = { x: x2, y: 1 - y2 };

  return (
    <svg
      viewBox={VIEW_BOX}
      role="img"
      aria-label="Easing curve"
      className={cn("aspect-[13/17] overflow-visible", className)}
    >
      <rect
        x="0"
        y="0"
        width="1"
        height="1"
        className="fill-none stroke-border"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="0"
        y1="1"
        x2="1"
        y2="0"
        className="stroke-border"
        strokeWidth="1"
        strokeDasharray="4 4"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="0"
        y1="1"
        x2={p1.x}
        y2={p1.y}
        className="stroke-muted-foreground"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="1"
        y1="0"
        x2={p2.x}
        y2={p2.y}
        className="stroke-muted-foreground"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={curvePath(curve)}
        className="fill-none stroke-primary"
        strokeWidth="2.5"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={p1.x} cy={p1.y} r="0.03" className="fill-foreground" />
      <circle cx={p2.x} cy={p2.y} r="0.03" className="fill-foreground" />
    </svg>
  );
}
