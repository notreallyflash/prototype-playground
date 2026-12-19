"use client";

import { useEffect, useRef } from "react";
import { PlayIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CurvePreview } from "./curve-preview";
import { toCssEasing } from "./easing";
import type { MotionSettings } from "./types";
import { useReducedMotion } from "./use-reduced-motion";

// The object travels the full width of its track. `cqw` keeps the end point
// correct at any width without measuring in JS.
const KEYFRAMES: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(calc(100cqw - 100%))" },
];

type MotionStageProps = {
  settings: MotionSettings;
  /** Increments each time the user asks for a replay. */
  replayCount: number;
  onReplay: () => void;
};

export function MotionStage({ settings, replayCount, onReplay }: MotionStageProps) {
  const objectRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const lastReplayRef = useRef(replayCount);
  const reducedMotion = useReducedMotion();
  const easing = toCssEasing(settings.curve);
  const { duration } = settings;

  // Live replay: restart whenever the settings change or Replay is pressed.
  // With reduced motion, settings changes jump to the end; only an explicit
  // Replay animates.
  useEffect(() => {
    const el = objectRef.current;
    if (!el) return;
    const requested = replayCount !== lastReplayRef.current;
    lastReplayRef.current = replayCount;

    animationRef.current?.cancel();
    const animation = el.animate(KEYFRAMES, { duration, easing, fill: "both" });
    animationRef.current = animation;
    if (reducedMotion && !requested) animation.finish();
  }, [duration, easing, replayCount, reducedMotion]);

  useEffect(() => () => animationRef.current?.cancel(), []);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-6 py-6 sm:gap-10 sm:py-8">
      {/* The curve gives up height first when the mobile drawer opens. */}
      <div className="flex min-h-0 w-full max-h-56 flex-1 justify-center">
        <CurvePreview curve={settings.curve} className="h-full max-h-full" />
      </div>

      <div className="w-full max-w-xl shrink-0 rounded-2xl bg-muted p-2">
        <div className="@container relative h-12">
          <div
            ref={objectRef}
            className="absolute top-0 left-0 size-12 rounded-xl bg-primary"
          />
        </div>
      </div>

      {/* Icon-only below sm:, labelled from sm: up; the name is always "Replay". */}
      <Button
        variant="outline"
        className="size-11 shrink-0 gap-2 sm:w-auto sm:px-5"
        onClick={onReplay}
      >
        <PlayIcon />
        <span className="sr-only sm:not-sr-only">Replay</span>
      </Button>
    </div>
  );
}
