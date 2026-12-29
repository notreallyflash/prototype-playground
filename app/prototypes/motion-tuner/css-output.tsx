"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toCssEasing } from "./easing.mjs";
import type { MotionSettings } from "./types";
import { useCopy } from "./use-copy";

/** The CSS for exactly what is on screen; Copy takes exactly what is shown. */
export function CssOutput({ settings, className }: { settings: MotionSettings; className?: string }) {
  const easing = toCssEasing(settings.curve);
  const before = `transition: transform ${settings.duration}ms `;
  const [result, copy] = useCopy(`${before}${easing};`);

  return (
    <div className={cn("relative flex min-w-0 flex-1 items-center gap-1 rounded-lg border bg-card pl-3", className)}>
      <code data-css className="annotation min-w-0 flex-1 py-1 wrap-break-word select-all">
        {before}
        {/* Not announced: it changes on every step of a drag. */}
        <output aria-live="off">{easing}</output>;
      </code>
      <Button variant="ghost" className="size-11 shrink-0 sm:w-24" onClick={copy}>
        {result === "copied" ? <CheckIcon /> : <CopyIcon />}
        <span className="sr-only sm:not-sr-only">Copy</span>
      </Button>
      <span role="status" className="absolute right-0 bottom-full z-10 mb-2">
        {result && (
          <span className="block rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground">
            {result === "copied" ? "Copied" : "Couldn't copy. Select the text instead."}
          </span>
        )}
      </span>
    </div>
  );
}
