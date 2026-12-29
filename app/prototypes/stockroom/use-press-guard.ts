"use client";

import { useEffect } from "react";
import { createPressGuard, SAME_SPOT_PX } from "./press-guard.mjs";

const PRESSABLE = "button, a, label, select, [role=button], [data-slot=sheet-overlay]";
const LOOK_EVERY_MS = 100;
/** Longer than an answer can take (api-client.ts), as that is what moves things. */
const WATCH_MS = 20_000;
/** A finger that moves further than this is scrolling, not tapping. */
const SCROLL_PX = 10;

/** The spot itself and two rings around it: nothing 44px wide fits between them. */
const AROUND = [[0, 0], ...[SAME_SPOT_PX / 2, SAME_SPOT_PX].flatMap((r) => Array.from({ length: 8 }, (_, i) => [r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4)]))];

const pressableAt = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>(PRESSABLE) : null);

const describe = (key: HTMLElement) => {
  const { left, top } = key.getBoundingClientRect();
  return { key, label: key.textContent ?? "", left, top };
};

/**
 * What a press around a spot could reach now. What a sheet covers isn't there.
 * Null when nothing can be pressed at all: while the browser takes its picture
 * for a list transition, every point is <html>. That says nothing about the buttons.
 */
const reachable = ({ x, y }: { x: number; y: number }, also: HTMLElement | null) => {
  const there = AROUND.map(([dx, dy]) => document.elementFromPoint(x + dx, y + dy));
  if (!also && there.every((element) => element === null || element === document.documentElement)) return null;
  return [...new Set([also, ...there.map(pressableAt)])].filter((key) => key !== null).map(describe);
};

/**
 * For the whole page: stops a repeated click or tap from pressing something
 * that has only just come under the pointer (press-guard.mjs), also when a
 * sheet opens over the spot or closes and uncovers it, Trail's header included.
 * Enter and Space go where focus is, which each form decides; held down, Enter
 * presses once, not again on whatever has focus next.
 */
export function usePressGuard() {
  useEffect(() => {
    const rules = createPressGuard();
    let timer: ReturnType<typeof setInterval> | undefined;
    let touch: { x: number; y: number } | null = null;

    const forget = () => {
      clearInterval(timer);
      rules.forget();
    };
    const pressOf = (event: MouseEvent) => {
      // A press from the keyboard has no click count.
      const key = event.detail === 0 ? null : pressableAt(event.target);
      if (!key) return null;
      const press = { key, x: event.clientX, y: event.clientY };
      // Somewhere else, everything there counts as settled.
      if (!rules.isNear(press)) rules.forget();
      rules.look(reachable(rules.spot() ?? press, key) ?? [], performance.now());
      return press;
    };
    const stop = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };

    const onClick = (event: MouseEvent) => {
      const press = pressOf(event);
      if (!press) return;
      // When it was made, not when a busy page got round to it.
      if (!rules.press(press, event.timeStamp)) stop(event);
      clearInterval(timer);
      const until = performance.now() + WATCH_MS;
      timer = setInterval(() => {
        const spot = rules.spot();
        if (!spot || performance.now() > until) return forget();
        const now = reachable(spot, null);
        if (now) rules.look(now, performance.now());
      }, LOOK_EVERY_MS);
    };
    // A press that is going to be ignored doesn't move focus or open a list either.
    const onMouseDown = (event: MouseEvent) => {
      if (!rules.isNear({ x: event.clientX, y: event.clientY })) return;
      const press = pressOf(event);
      if (press && rules.isStray(press, event.timeStamp)) event.preventDefault();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" && event.repeat) event.preventDefault();
      // After a key, the next click isn't the second half of a double click.
      if (!event.repeat) forget();
    };
    const at = ({ touches: [first] }: TouchEvent) => (first ? { x: first.clientX, y: first.clientY } : null);
    const onTouchStart = (event: TouchEvent) => {
      touch = at(event);
    };
    const onTouchMove = (event: TouchEvent) => {
      const now = at(event);
      if (!touch || !now || Math.hypot(now.x - touch.x, now.y - touch.y) > SCROLL_PX) forget();
    };

    // On window, so it comes before React and Base UI.
    const early = { capture: true };
    const watch = { capture: true, passive: true };
    window.addEventListener("click", onClick, early);
    window.addEventListener("mousedown", onMouseDown, early);
    window.addEventListener("keydown", onKeyDown, early);
    window.addEventListener("wheel", forget, watch);
    window.addEventListener("touchstart", onTouchStart, watch);
    window.addEventListener("touchmove", onTouchMove, watch);
    return () => {
      clearInterval(timer);
      window.removeEventListener("click", onClick, early);
      window.removeEventListener("mousedown", onMouseDown, early);
      window.removeEventListener("keydown", onKeyDown, early);
      window.removeEventListener("wheel", forget, watch);
      window.removeEventListener("touchstart", onTouchStart, watch);
      window.removeEventListener("touchmove", onTouchMove, watch);
    };
  }, []);
}
