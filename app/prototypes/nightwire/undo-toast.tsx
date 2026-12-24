"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { UNDO_MS } from "./data";
import type { Undo } from "./use-tasks";

type UndoToastProps = { undo: Undo | null; onUndo: (undo: Undo) => void; onExpire: () => void };

/** Says what just happened and offers to take it back. The live region stays mounted so it is announced. */
export function UndoToast({ undo, onUndo, onExpire }: UndoToastProps) {
  // Which one is pointed at or focused: it waits, then gets its full time again.
  const [held, setHeld] = useState<Undo | null>(null);
  const waiting = undo !== null && held === undo;

  useEffect(() => {
    if (!undo || waiting) return;
    const timer = window.setTimeout(onExpire, UNDO_MS);
    return () => window.clearTimeout(timer);
    // onExpire only clears the undo; a new function must not restart the time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undo, waiting]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {undo && (
        <div
          onPointerEnter={() => setHeld(undo)}
          onPointerLeave={(event) => !event.currentTarget.contains(document.activeElement) && setHeld(null)}
          onFocus={() => setHeld(undo)}
          onBlur={() => setHeld(null)}
          style={{ viewTransitionName: "nightwire-toast" }}
          className="pointer-events-auto flex max-w-full items-center gap-2 rounded-lg border border-input bg-card py-1 pr-1 pl-4 shadow-lg transition duration-200 ease-out-quart motion-reduce:transition-none starting:translate-y-2 starting:opacity-0"
        >
          <span className="min-w-0 truncate text-sm">{undo.message}</span>
          <Button variant="ghost" className="h-11 px-4 font-bold" onClick={() => onUndo(undo)}>Undo</Button>
        </div>
      )}
    </div>
  );
}
