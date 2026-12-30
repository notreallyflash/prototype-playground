"use client";

import { useSyncExternalStore } from "react";
import { region } from "@/lib/region.mjs";
import { dayKey } from "./dates.mjs";

function subscribe(onChange: () => void) {
  let midnight = 0;
  // Every check sets the midnight timer again: a computer that slept would fire it late.
  const check = () => {
    onChange();
    window.clearTimeout(midnight);
    midnight = window.setTimeout(check, region.msUntilNextDay(Date.now()));
  };
  check();
  const timer = window.setInterval(check, 30_000);
  document.addEventListener("visibilitychange", check);
  return () => {
    window.clearTimeout(midnight);
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
}

/** Kuwait's calendar day; rolls over at midnight there. Null during server render, so a page built earlier never shows its build day. */
export function useToday(): string | null {
  return useSyncExternalStore<string | null>(subscribe, () => dayKey(new Date()), () => null);
}
