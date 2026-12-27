"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "./api-client";
import { mayMoveFocus } from "./form-problem";
import { useToast } from "./toast";

/**
 * What the data is, and Reset demo data (W9) with an inline confirm that
 * opens its height, so nothing jumps.
 */
export function DataNotice({ dataSetId, onReset }: { dataSetId: string | undefined; onReset: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The confirm closes over its own buttons, so focus goes back to what opened it.
  const openerRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const close = () => {
    if (mayMoveFocus(confirmRef.current)) openerRef.current?.focus();
    setConfirming(false);
  };
  const toast = useToast();

  async function reset() {
    if (resetting) return;
    setResetting(true);
    setError(null);
    // The list may have failed to load: ask which data there is now.
    const list = dataSetId ? null : await api.list();
    const result = list && !list.ok ? list : await api.reset({ dataSetId: list?.ok ? list.data.dataSetId : (dataSetId ?? "") });
    setResetting(false);
    if (result.ok) {
      close();
      toast(result.data.reset ? "Demo data reset." : "The demo data had already been reset. This is the latest.");
      onReset();
    } else setError(result.error.status === 401 ? "You've been signed out. Sign in again to reset." : result.error.message);
  }

  return (
    // Held down, Enter presses once, as in the sheets (panel.tsx).
    <div className="flex flex-col" data-thumbnail-hide onKeyDownCapture={(event) => event.key === "Enter" && event.repeat && event.preventDefault()}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="annotation text-muted-foreground">Demo data, shared by everyone signed in. Resets when the server restarts.</p>
        <button
          ref={openerRef}
          type="button"
          aria-expanded={confirming}
          aria-controls="stockroom-reset"
          onClick={() => setConfirming((c) => !c)}
          className="annotation -mx-2 min-h-11 rounded-lg px-2 text-foreground underline-offset-4 hover:underline active:underline"
        >
          Reset demo data
        </button>
      </div>
      <div
        ref={confirmRef}
        id="stockroom-reset"
        inert={!confirming}
        className={`grid transition-[grid-template-rows] duration-300 ease-out-quart motion-reduce:transition-none ${confirming ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="overflow-hidden">
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
            <p className="text-sm">Reset all changes? Everyone signed in gets the original 60 products back.</p>
            <div className="flex gap-2">
              <Button variant="ghost" className="h-11 rounded-xl" onClick={close}>
                Cancel
              </Button>
              <Button className="h-11 rounded-xl" onClick={() => void reset()} disabled={resetting} focusableWhenDisabled>
                {resetting ? "Resetting…" : "Reset"}
              </Button>
            </div>
            {error && (
              <p role="alert" className="w-full text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
