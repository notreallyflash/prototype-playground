"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { nudgeSize, setHandle, snap } from "./easing.mjs";
import { X_RANGE, Y_RANGE } from "./data.mjs";
import type { Bezier } from "./types";

const ARROWS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

type CurveHandleProps = {
  handle: 0 | 1;
  curve: Bezier;
  /** The box that spans the graph's whole x and y range. */
  plotRef: RefObject<HTMLDivElement | null>;
  onChange: (curve: Bezier) => void;
};

/** A control point: drag it, or focus it and use the arrow keys. */
export function CurveHandle({ handle, curve, plotRef, onChange }: CurveHandleProps) {
  const x = curve[handle * 2];
  const y = curve[handle * 2 + 1];
  /** Pointer to handle centre, so grabbing it off-centre doesn't move it. */
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const [held, setHeld] = useState(false);
  const height = Y_RANGE.max - Y_RANGE.min;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    grab.current = { dx: event.clientX - (box.x + box.width / 2), dy: event.clientY - (box.y + box.height / 2) };
    event.currentTarget.setPointerCapture(event.pointerId);
    setHeld(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const plot = plotRef.current?.getBoundingClientRect();
    if (!grab.current || !plot) return;
    const nextX = snap((event.clientX - grab.current.dx - plot.x) / plot.width, X_RANGE);
    const nextY = snap(Y_RANGE.max - ((event.clientY - grab.current.dy - plot.y) / plot.height) * height, Y_RANGE);
    if (nextX !== x || nextY !== y) onChange(setHandle(curve, handle, nextX, nextY));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key];
    if (!arrow) return;
    event.preventDefault();
    const size = nudgeSize(X_RANGE, event);
    onChange(setHandle(curve, handle, x + arrow[0] * size, y + arrow[1] * size));
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={`Handle ${handle + 1}, shapes the ${handle === 0 ? "start" : "end"}`}
      aria-valuemin={Y_RANGE.min}
      aria-valuemax={Y_RANGE.max}
      aria-valuenow={y}
      aria-valuetext={`x ${x}, y ${y}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onLostPointerCapture={() => {
        grab.current = null;
        setHeld(false);
      }}
      onKeyDown={onKeyDown}
      style={{ left: `${x * 100}%`, top: `${((Y_RANGE.max - y) / height) * 100}%` }}
      className="group absolute flex size-11 -translate-1/2 cursor-grab touch-none items-center justify-center rounded-full select-none hover:z-10 focus-visible:z-10 active:z-10 active:cursor-grabbing"
    >
      <span className="annotation flex size-6 items-center justify-center rounded-full border-2 border-primary bg-background transition-[border-color,scale] duration-150 ease-out-quart group-hover:scale-115 group-focus-visible:scale-115 group-focus-visible:border-signal group-active:scale-125 group-active:border-signal motion-reduce:transition-none">
        {handle + 1}
      </span>
      {/* Where it is, while it is moved: above a finger, and always inside the graph. */}
      <span
        aria-hidden
        data-readout
        className={cn(
          "annotation pointer-events-none absolute rounded-md bg-primary px-2 py-1 whitespace-nowrap text-primary-foreground group-focus-visible:visible",
          !held && "invisible",
          y > 1.2 ? "top-full" : "bottom-full",
          x < 0.2 ? "left-0" : x > 0.8 ? "right-0" : "left-1/2 -translate-x-1/2",
        )}
      >
        {x.toFixed(2)}, {y.toFixed(2)}
      </span>
    </div>
  );
}
