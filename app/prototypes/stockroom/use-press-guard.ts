"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { createPressGuard } from "./press-guard.mjs";

const PRESSABLE = "button, a, label, select, [role=button]";
const LOOK_EVERY_MS = 100;
/** Longer than an answer can take (api-client.ts), as that is what moves things. */
const WATCH_MS = 20_000;

const pressablesIn = (sheet: HTMLElement) =>
  [...sheet.querySelectorAll<HTMLElement>(PRESSABLE)].map((key) => {
    const { left, top } = key.getBoundingClientRect();
    return { key, label: key.textContent ?? "", left, top };
  });

/**
 * For a sheet: stops a repeated click or tap from pressing something that has
 * only just moved under the pointer (press-guard.mjs). Enter and Space aren't
 * its business: they go where focus is, which each form decides.
 */
export function usePressGuard() {
  const guard = useRef<ReturnType<typeof createPressGuard> | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const forget = () => {
    clearInterval(timer.current);
    guard.current?.forget();
  };
  useEffect(() => () => clearInterval(timer.current), []);

  const onClickCapture = (event: MouseEvent<HTMLElement>) => {
    // A press from the keyboard has no click count.
    if (event.detail === 0 || !(event.target instanceof Element)) return;
    const key = event.target.closest(PRESSABLE);
    if (!key) return;
    const sheet = event.currentTarget;
    const rules = (guard.current ??= createPressGuard());
    rules.look(pressablesIn(sheet), performance.now());
    // When it was made, not when a busy page got round to it.
    if (!rules.press({ key, x: event.clientX, y: event.clientY }, event.timeStamp)) {
      event.preventDefault();
      event.stopPropagation();
    }
    clearInterval(timer.current);
    const until = performance.now() + WATCH_MS;
    timer.current = setInterval(() => {
      if (!sheet.isConnected || performance.now() > until) forget();
      else rules.look(pressablesIn(sheet), performance.now());
    }, LOOK_EVERY_MS);
  };

  return { onClickCapture, onWheel: forget, onTouchMove: forget };
}
