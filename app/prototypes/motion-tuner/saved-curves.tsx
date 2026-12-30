"use client";

import { useRef, useState } from "react";
import { BookmarkIcon, CheckIcon, XIcon } from "lucide-react";
import { useIsSaved } from "@/components/control-panel/use-persistent-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SAVED_KEY, SAVED_MAX } from "./data.mjs";
import { curvePath, savedName } from "./easing.mjs";
import { TabButton } from "./tab-button";
import type { Tuner } from "./use-tuner";
import { useReducedMotion } from "./use-reduced-motion";

/** The curves worth keeping, each with its duration, in this browser. */
export function SavedCurves({ tuner }: { tuner: Tuner }) {
  const { saved, savedAs } = tuner;
  const [leaving, setLeaving] = useState<number | null>(null);
  const reducedMotion = useReducedMotion();
  const stored = useIsSaved(SAVED_KEY);
  const saveButton = useRef<HTMLButtonElement>(null);
  const full = saved.length >= SAVED_MAX;

  const remove = (id: number) => {
    saveButton.current?.focus({ preventScroll: true }); // the button pressed is about to go
    if (reducedMotion) tuner.removeSaved(id);
    else setLeaving(id);
  };

  return (
    <div className="flex flex-col">
      <Button ref={saveButton} variant="outline" className="h-11" disabled={Boolean(savedAs) || full} focusableWhenDisabled onClick={tuner.save}>
        {savedAs ? <CheckIcon /> : <BookmarkIcon />}
        {savedAs ? `Saved as ${savedName(savedAs)}` : full ? `${SAVED_MAX} saved: remove one first` : "Save this curve"}
      </Button>
      <ul aria-label="Your curves">
        {saved.map((one) => (
          <li
            key={one.id}
            onTransitionEnd={(event) => {
              if (event.target !== event.currentTarget || leaving !== one.id) return;
              setLeaving(null);
              tuner.removeSaved(one.id);
            }}
            className={cn(
              "grid transition-[grid-template-rows] duration-300 ease-out-quart motion-reduce:transition-none starting:grid-rows-[0fr]",
              leaving === one.id ? "grid-rows-[0fr]" : "grid-rows-[1fr]",
            )}
          >
            {/* Clips only downwards, so the focus outline shows at the sides. */}
            <div className="min-h-0 [clip-path:inset(0_-1rem)]">
              <div className="flex gap-2 pt-2 pb-1">
                <TabButton pressed={one === savedAs} onClick={() => tuner.openSaved(one)} className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 text-left">
                  <svg aria-hidden viewBox="0 0 1 1" className="size-5 shrink-0 overflow-visible fill-none stroke-current">
                    <path d={curvePath(one.curve)} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  </svg>
                  <span className="flex-1 font-medium text-foreground">{savedName(one)}</span>
                  <span className="annotation pr-1">{one.duration} ms</span>
                </TabButton>
                <Button variant="ghost" className="size-11" aria-label={`Remove ${savedName(one)}`} onClick={() => remove(one.id)}>
                  <XIcon />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {(saved.length === 0 || !stored) && (
        <p className="pt-2 text-xs text-pretty text-muted-foreground">
          {stored ? "Keeps the curve and its duration in this browser, even after Reset." : "This browser isn't storing anything, so these last until you close the page."}
        </p>
      )}
    </div>
  );
}
