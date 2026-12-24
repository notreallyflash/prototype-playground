import { flushSync } from "react-dom";

/** Runs a state change in a view transition, so rows fade and slide. Instant when unsupported or with reduced motion. */
export function withViewTransition(update: () => void) {
  if (
    typeof document.startViewTransition !== "function" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    flushSync(update);
    return;
  }
  // A newer transition skips this one and rejects `ready`; the update still runs.
  document
    .startViewTransition(() => flushSync(update))
    .ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && (error.name === "AbortError" || error.name === "InvalidStateError"))) throw error;
    });
}
