"use client";

import { useEffect, useRef } from "react";
import { KitButton } from "@/components/nightwire/kit-button";
import { cn } from "@/lib/utils";

type UnsavedPromptProps = { open: boolean; canSave: boolean; onSave: () => void; onDiscard: () => void; onKeep: () => void };

/** Asks before unsaved edits are lost. Sits under the form, always in view, and opens in place. */
export function UnsavedPrompt({ open, canSave, onSave, onDiscard, onKeep }: UnsavedPromptProps) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) box.current?.focus({ preventScroll: true });
  }, [open]);

  return (
    <div
      inert={!open}
      className={cn(
        "grid shrink-0 transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div
          ref={box}
          tabIndex={-1}
          role="group"
          aria-labelledby="nightwire-unsaved"
          className="flex flex-col gap-3 border-t px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] outline-hidden"
        >
          <p id="nightwire-unsaved" className="font-bold">Save your changes?</p>
          <div className="flex flex-wrap gap-2">
            <KitButton disabled={!canSave} onClick={onSave}>Save</KitButton>
            <KitButton tone="outline" onClick={onKeep}>Keep editing</KitButton>
            <KitButton tone="danger" onClick={onDiscard}>Discard</KitButton>
          </div>
        </div>
      </div>
    </div>
  );
}
