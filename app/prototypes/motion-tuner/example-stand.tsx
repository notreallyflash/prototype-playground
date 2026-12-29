"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { curveName, describeCurve, describeDuration, toCssEasing } from "./easing.mjs";
import styles from "./example.module.css";
import { EXAMPLES, type Example } from "./examples";
import type { PreviewPlayer } from "./preview-player";
import type { Bezier, MotionSettings } from "./types";

type ExampleStandProps = {
  settings: MotionSettings;
  compared: Bezier | null;
  player: PreviewPlayer;
  reducedMotion: boolean;
  className?: string;
};

/** The tuned motion on something recognisable, to point at, focus, press or tap. */
export function ExampleStand({ settings, compared, player, reducedMotion, className }: ExampleStandProps) {
  const [example, setExample] = useState(EXAMPLES[0]);
  const shown = useRef(example);
  useEffect(() => {
    if (shown.current === example) return;
    shown.current = example;
    if (!reducedMotion) player.replay();
  }, [example, player, reducedMotion]);

  return (
    <section aria-label="In use" className={cn("flex min-w-0 flex-col gap-3 [@container_stage_(height<30rem)]:gap-2", className)}>
      <div role="group" aria-label="Example" className="grid shrink-0 grid-cols-3 gap-2">
        {EXAMPLES.map((e) => (
          <button
            key={e.id}
            type="button"
            aria-pressed={e === example}
            onClick={() => setExample(e)}
            className={cn(
              "min-h-11 rounded-lg border px-1 text-sm transition-[color,background-color,border-color,box-shadow] duration-200 ease-out-quart hover:bg-muted active:bg-muted motion-reduce:transition-none",
              e === example ? "border-signal shadow-[inset_0_0_0_1px_var(--signal)]" : "text-muted-foreground hover:text-foreground active:text-foreground",
            )}
          >
            {e.tab}
          </button>
        ))}
      </div>
      <Copies key={example.id} example={example} settings={settings} compared={compared} player={player} reducedMotion={reducedMotion} />
      <div className={cn("flex shrink-0 flex-col gap-1 text-sm text-pretty [@container_stage_(height<30rem)]:hidden", compared && "[@container_stage_(height<46rem)]:hidden")}>
        <p data-feel>
          {describeCurve(settings.curve)} {settings.duration} ms: {describeDuration(settings.duration)}
        </p>
        <p className="text-xs text-muted-foreground">
          <span className="pointer-coarse:hidden">Point at the card and away, press it, or Tab to it.</span>
          <span className="hidden pointer-coarse:inline">Tap the card, then tap again.</span> An example only: nothing changes in the real apps.
        </p>
      </div>
    </section>
  );
}

type CopiesProps = Omit<ExampleStandProps, "className"> & { example: Example };

function Copies({ example, settings, compared, player, reducedMotion }: CopiesProps) {
  const [done, setDone] = useState(false);
  const [by, setBy] = useState({ pointer: false, focus: false });
  const held = by.pointer || by.focus || done;
  const { rig } = player;
  const { attachCurrent, attachCompared } = rig;

  // Every step the user takes runs the dot on the graph too, on the same curve.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    rig.hold(held);
    player.follow(reducedMotion);
    // Not on a change of reducedMotion alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held, done, rig, player]);

  const { Card, action } = example;
  const copy = (curve: Bezier) => ({
    "data-done": done ? "" : undefined,
    className: cn(styles.copy, "group/copy flex flex-col gap-1"),
    style: { "--motion-duration": `${settings.duration}ms`, "--motion-ease": toCssEasing(curve) } as CSSProperties,
  });

  return (
    <div className="flex flex-1 flex-col justify-center">
      {/* This box never moves, so what moves inside can't slip from under the pointer. */}
      <div
        data-example={example.id}
        className="flex flex-col gap-2"
        // A finger has no hover: it taps, and taps again to go back.
        onPointerEnter={(event) => event.pointerType !== "touch" && setBy((now) => ({ ...now, pointer: true }))}
        onPointerLeave={(event) => {
          if (event.pointerType === "touch") return;
          setBy((now) => ({ ...now, pointer: false }));
          setDone(false); // ready to try again
        }}
      >
        <div ref={attachCurrent} {...copy(settings.curve)}>
          {compared && <span className="annotation text-muted-foreground">{curveName(settings.curve)}</span>}
          <button
            type="button"
            aria-pressed={done}
            aria-label={action}
            onClick={() => setDone(!done)}
            onFocus={(event) => {
              const focus = event.currentTarget.matches(":focus-visible");
              setBy((now) => ({ ...now, focus }));
            }}
            onBlur={() => {
              setBy((now) => ({ ...now, focus: false }));
              setDone(false);
            }}
            // The press answers at once, whatever is being tuned.
            className="block w-full touch-manipulation rounded-xl transition-[scale] duration-100 ease-out active:scale-98 motion-reduce:transition-none"
          >
            <Card done={done} />
          </button>
        </div>
        {compared && (
          // Only to look at. On a short stage it is folded away, not display:
          // none: in a container query, that made Chromium cancel its
          // transitions on tall stages too.
          <div aria-hidden className="[@container_stage_(height<38rem)]:invisible [@container_stage_(height<38rem)]:-mt-2 [@container_stage_(height<38rem)]:h-0 [@container_stage_(height<38rem)]:overflow-hidden">
            <div ref={attachCompared} {...copy(compared)}>
              <span className="annotation text-muted-foreground">{curveName(compared)}, compared</span>
              <Card done={done} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
