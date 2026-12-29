import { useSyncExternalStore } from "react";

let now = 0;

function subscribe(notify: () => void) {
  const tick = () => {
    now = Date.now();
    notify();
  };
  tick();
  const timer = setInterval(tick, 30_000);
  // A sleeping computer or a hidden tab stops the timer.
  document.addEventListener("visibilitychange", tick);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", tick);
  };
}

/** The current time, refreshed every half minute. Null while the server renders: its clock is not the visitor's. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribe, () => now || (now = Date.now()), () => null);
}
