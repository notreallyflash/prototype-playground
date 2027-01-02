"use client";

import { useRef } from "react";
import { CurveHandle } from "./curve-handle";
import { curvePath, describeDifference, findPreset } from "./easing.mjs";
import type { PreviewPlayer } from "./preview-player";
import type { Bezier } from "./types";

const QUARTERS = [0.25, 0.5, 0.75];

type CurveGraphProps = {
  curve: Bezier;
  compared: Bezier | null;
  name: string;
  comparedName: string | null;
  player: PreviewPlayer;
  onChange: (curve: Bezier) => void;
};

/**
 * The curve on its whole editable range: x 0 to 1, y -0.5 to 1.5. The scale
 * never changes, so a handle stays under the pointer. The SVG stretches to
 * the box; strokes don't.
 */
export function CurveGraph({ curve, compared, name, comparedName, player, onChange }: CurveGraphProps) {
  const plotRef = useRef<HTMLDivElement>(null);
  const [x1, y1, x2, y2] = curve;
  const { attachDotX, attachDotY } = player;

  return (
    <div className="relative size-full rounded-2xl border bg-card">
      {/* In the margin, each reading up beside its own line: a handle can be anywhere on the plot, but never here. */}
      <div aria-hidden className="annotation pointer-events-none text-muted-foreground">
        <span className="absolute top-[calc(25%+8px)] left-1 leading-3 rotate-180 [writing-mode:vertical-rl]">end</span>
        <span className="absolute bottom-[calc(25%+8px)] left-1 leading-3 rotate-180 [writing-mode:vertical-rl] [@container_stage_(height<26rem)]:hidden">start</span>
      </div>
      <div ref={plotRef} className="absolute inset-x-8 inset-y-4 [container-type:size]">
        <svg
          viewBox="0 -0.5 1 2"
          preserveAspectRatio="none"
          role="img"
          aria-label={`Easing curve: ${name}${comparedName ? `, compared with ${comparedName}` : ""}`}
          className="absolute inset-0 size-full overflow-visible fill-none [&_*]:[vector-effect:non-scaling-stroke]"
        >
          <g className="stroke-border">
            <rect width="1" height="1" className="fill-muted/50" />
            {QUARTERS.map((n) => (
              <path key={n} d={`M ${n} 0 V 1 M 0 ${n} H 1`} />
            ))}
            <path d="M 0 1 L 1 0" strokeDasharray="2 4" />
          </g>
          {compared && (
            <path data-curve="compared" d={curvePath(compared)} className="stroke-muted-foreground" strokeWidth="2" strokeDasharray="6 5" />
          )}
          <path d={`M 0 1 L ${x1} ${1 - y1} M 1 0 L ${x2} ${1 - y2}`} className="stroke-muted-foreground" />
          <path data-curve="current" d={curvePath(curve)} className="stroke-primary" strokeWidth="3" strokeLinecap="round" />
        </svg>

        {/* Where the animation is now: across is time, up is progress. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-3/4">
          <div ref={attachDotX} className="w-full">
            <div ref={attachDotY} className="size-0">
              <div data-playhead className="size-3 -translate-1/2 rounded-full bg-primary ring-4 ring-card" />
            </div>
          </div>
        </div>

        <CurveHandle handle={0} curve={curve} plotRef={plotRef} onChange={onChange} />
        <CurveHandle handle={1} curve={curve} plotRef={plotRef} onChange={onChange} />
      </div>

      <div aria-hidden className="annotation pointer-events-none text-muted-foreground">
        <span className="absolute top-2 left-3">↑ how far</span>
        <span className="absolute right-3 bottom-2">time →</span>
      </div>
      {/* All there is to know about a curve, or how two of them differ. How to shape it goes once it has been shaped. */}
      <p className="pointer-events-none absolute bottom-2 left-3 max-w-[70%] text-xs text-pretty sm:text-sm [@container_stage_(height<26rem)]:hidden">
        {compared ? describeDifference(curve, compared) : "Steep is fast, flat is slow."}
        {!compared && findPreset(curve) && " Drag 1 to shape the start, 2 the end."}
      </p>
    </div>
  );
}
