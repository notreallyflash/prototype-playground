"use client";

import { useEffect, useRef, type RefObject } from "react";
import { LIST_HEADING } from "./panel";

/**
 * When what had focus on the page goes away (a row that no longer matches,
 * "Clear filters", "Try again"), the browser drops focus to the top of the
 * page. This sends it to the list's heading instead. Only then: a click on
 * plain text, or a sheet that is open, keeps its own.
 */
export function useKeptFocus(page: RefObject<HTMLElement | null>) {
  const last = useRef<{ element: HTMLElement; shown: boolean } | null>(null);

  useEffect(() => {
    const onFocus = ({ target }: FocusEvent) => {
      const element = target instanceof HTMLElement && page.current?.contains(target) ? target : null;
      last.current = element && { element, shown: element.matches(":focus-visible") };
    };
    // Pressing elsewhere lets go of it; what takes focus then says so itself.
    const onMouseDown = ({ target }: MouseEvent) => {
      if (!(target instanceof Node && last.current?.element.contains(target))) last.current = null;
    };
    document.addEventListener("focusin", onFocus);
    document.addEventListener("mousedown", onMouseDown, true);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("mousedown", onMouseDown, true);
    };
  }, [page]);

  // After every update of the page, as that is what takes things away.
  useEffect(() => {
    const was = last.current;
    if (!was || was.element.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
    last.current = null;
    // With a pointer nobody sees the focus, so the page doesn't move for it.
    document.getElementById(LIST_HEADING)?.focus({ preventScroll: !was.shown });
  });
}
