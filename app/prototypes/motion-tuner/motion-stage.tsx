"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ChartSplineIcon, PanelsTopLeftIcon, PauseIcon, PlayIcon, RotateCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CssOutput } from "./css-output";
import { CurveGraph } from "./curve-graph";
import { toCssEasing } from "./easing.mjs";
import { ExampleStand } from "./example-stand";
import { EXAMPLES } from "./examples";
import { FeelStrip } from "./feel-picker";
import { Intro } from "./intro";
import { PreviewPlayer } from "./preview-player";
import { PreviewTrack } from "./preview-track";
import { STACKED } from "./stacked";
import { TabButton } from "./tab-button";
import type { Bezier, MotionSettings } from "./types";
import { UseIt } from "./use-it";
import { useReducedMotion } from "./use-reduced-motion";

type View = "use" | "curve";
/** Shown on a narrow stage only. */
const NARROW = "[@container_stage_(width>=42rem)]:hidden";

type MotionStageProps = {
  settings: MotionSettings;
  compared: Bezier | null;
  name: string;
  comparedName: string | null;
  /** By hand, on the graph. */
  onCurveChange: (curve: Bezier) => void;
  onPick: (curve: Bezier) => void;
  /** Compares with what a browser does by itself, or stops comparing. */
  onCompareDefault: () => void;
};

export function MotionStage({ settings, compared, name, comparedName, onCurveChange, onPick, onCompareDefault }: MotionStageProps) {
  const [player] = useState(() => new PreviewPlayer());
  const status = useSyncExternalStore(player.subscribe, player.getStatus, player.getStatus);
  const reducedMotion = useReducedMotion();
  /** Side by side on a wide stage; a narrow one shows this one. */
  const [view, setView] = useState<View>("use");
  const [example, setExample] = useState(EXAMPLES[0]);
  const { duration, curve } = settings;
  const easing = toCssEasing(curve);
  const comparedEasing = compared && toCssEasing(compared);

  useEffect(() => {
    player.update({ duration, easing, comparedEasing }, reducedMotion);
  }, [player, duration, easing, comparedEasing, reducedMotion]);

  const playing = status === "playing";
  return (
    // The layout follows the stage's own height, which the open drawer takes from:
    // under 30rem the objects share a lane; under 22rem playback joins that lane
    // and the CSS waits until the drawer closes. The graph keeps what is saved.
    // The feels stay down to 26rem, so a small phone opens on them too.
    // By its width: from 42rem the example stands beside the graph.
    <div className="min-h-0 flex-1 [container:stage/size]">
      <div className="flex h-full flex-col items-center gap-2 overflow-x-hidden overflow-y-auto overscroll-contain p-3 sm:gap-4 sm:p-6 [@container_stage_(height<30rem)]:gap-2 [@container_stage_(height<30rem)]:p-2">
        <Intro
          comparing={compared !== null}
          onCompare={onCompareDefault}
          className={cn("hidden [@container_stage_(height>=33rem)]:flex", view === "curve" && "[@container_stage_(width<42rem)]:hidden!")}
        />
        {/* From lg: up the panel shows these. */}
        <FeelStrip curve={curve} onPick={onPick} className="self-start lg:hidden [@container_stage_(height<26rem)]:hidden" />
        {/* What to look at: an example, or the curve. A short stage keeps its height for the curve. */}
        <div role="group" aria-label="Show" className={cn("grid w-full shrink-0 grid-cols-4 gap-2", view === "curve" && "[@container_stage_(height<30rem)]:hidden", NARROW)}>
          {EXAMPLES.map((e) => (
            <TabButton
              key={e.id}
              pressed={view === "use" && e === example}
              onClick={() => {
                setExample(e);
                setView("use");
              }}
            >
              {e.tab}
            </TabButton>
          ))}
          <TabButton pressed={view === "curve"} onClick={() => setView("curve")} className="flex items-center justify-center gap-1.5">
            <ChartSplineIcon aria-hidden className="size-4" />
            Curve
          </TabButton>
        </div>
        <div className="flex min-h-40 w-full max-w-6xl flex-1 gap-4">
          <div className={cn("min-w-0 flex-1", view === "use" && "[@container_stage_(width<42rem)]:hidden")}>
            <CurveGraph curve={curve} compared={compared} name={name} comparedName={comparedName} player={player} onChange={onCurveChange} />
          </div>
          <ExampleStand
            example={example}
            onExample={setExample}
            settings={settings}
            compared={compared}
            name={name}
            comparedName={comparedName}
            player={player}
            reducedMotion={reducedMotion}
            className={cn("flex-1 [@container_stage_(width>=42rem)]:max-w-64 [@container_stage_(width>=58rem)]:max-w-72", view === "curve" && "[@container_stage_(width<42rem)]:hidden")}
          />
        </div>

        <div className="flex w-full max-w-6xl shrink-0 flex-wrap items-center gap-2 sm:gap-y-4 [@container_stage_(height<30rem)]:gap-y-2">
          <PreviewTrack
            name={name}
            comparedName={comparedName}
            player={player}
            className="basis-full [@container_stage_(height<22rem)]:order-last [@container_stage_(height<22rem)]:flex-1"
          />
          <Button variant="outline" className={cn(STACKED, "shrink-0 sm:w-24")} onClick={() => (playing ? player.pause() : player.play())}>
            {playing ? <PauseIcon /> : <PlayIcon />}
            {playing ? "Pause" : "Play"}
          </Button>
          <Button variant="outline" className={cn(STACKED, "shrink-0 sm:w-24")} onClick={() => player.replay()}>
            <RotateCwIcon />
            Replay
          </Button>
          {/* The way back, where the row above has given its height to the curve. */}
          {view === "curve" && (
            <Button
              variant="outline"
              className={cn(STACKED, "hidden shrink-0 [@container_stage_(height<30rem)]:inline-flex [@container_stage_(width>=42rem)]:hidden!")}
              onClick={() => setView("use")}
            >
              <PanelsTopLeftIcon />
              In use
            </Button>
          )}
          <CssOutput settings={settings} className="[@container_stage_(height<22rem)]:hidden" />
          <UseIt settings={settings} />
        </div>
      </div>
    </div>
  );
}
