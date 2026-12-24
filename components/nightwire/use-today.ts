"use client";

import { useSyncExternalStore } from "react";
import { dayKey } from "./dates.mjs";

function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, 30_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/** The visitor's calendar day; rolls over at midnight. Null during server render, which can't know it. */
export function useToday(): string | null {
  return useSyncExternalStore<string | null>(subscribe, () => dayKey(new Date()), () => null);
}
