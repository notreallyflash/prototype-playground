"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { PauseIcon, PlayIcon, RotateCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CssOutput } from "./css-output";
import { CurveGraph } from "./curve-graph";
import { curveName, toCssEasing } from "./easing.mjs";
import { PreviewPlayer } from "./preview-player";
import { PreviewTrack } from "./preview-track";
import type { Bezier, MotionSettings } from "./types";
import { useReducedMotion } from "./use-reduced-motion";

type MotionStageProps = {
  settings: MotionSettings;
  compared: Bezier | null;
  onCurveChange: (curve: Bezier) => void;
};

export function MotionStage({ settings, compared, onCurveChange }: MotionStageProps) {
  const [player] = useState(() => new PreviewPlayer());
  const status = useSyncExternalStore(player.subscribe, player.getStatus, player.getStatus);
  const reducedMotion = useReducedMotion();
  const { duration, curve } = settings;
  const easing = toCssEasing(curve);
  const comparedEasing = compared && toCssEasing(compared);

  useEffect(() => {
    player.update({ duration, easing, comparedEasing }, reducedMotion);
  }, [player, duration, easing, comparedEasing, reducedMotion]);

  const playing = status === "playing";
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-2 overflow-x-hidden overflow-y-auto p-3 sm:gap-4 sm:p-6">
      {/* The graph takes the room that is left, and gives it up first. */}
      <div className="flex min-h-24 w-full max-w-3xl flex-1">
        <CurveGraph curve={curve} compared={compared} player={player} onChange={onCurveChange} />
      </div>

      <div className="flex w-full max-w-3xl shrink-0 flex-col gap-2 sm:gap-4">
        <PreviewTrack name={curveName(curve)} comparedName={compared && curveName(compared)} player={player} />
        <div className="flex items-stretch gap-2">
          {/* Icon-only below sm:, labelled from sm: up. */}
          <Button className="size-11 shrink-0 self-center sm:w-24" onClick={() => (playing ? player.pause() : player.play())}>
            {playing ? <PauseIcon /> : <PlayIcon />}
            <span className="sr-only sm:not-sr-only">{playing ? "Pause" : "Play"}</span>
          </Button>
          <Button variant="outline" className="size-11 shrink-0 self-center sm:w-24" onClick={() => player.replay()}>
            <RotateCwIcon />
            <span className="sr-only sm:not-sr-only">Replay</span>
          </Button>
          <CssOutput settings={settings} />
        </div>
      </div>
    </div>
  );
}
