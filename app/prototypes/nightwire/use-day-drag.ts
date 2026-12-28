"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Task } from "@/components/nightwire/types.mjs";

/** How far the pointer moves before a press becomes a drag. */
const SLACK = 6;

type Drag = { task: Task; day: string | null };

/**
 * Drags a task onto a day of the week strip, with a mouse. Touch and the
 * keyboard use the row's calendar button. Pointer events, not the browser's
 * own drag and drop: Firefox can't start that one on a button.
 */
export function useDayDrag(onDrop: (task: Task, day: string) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  /** the label that follows the pointer */
  const ghost = useRef<HTMLDivElement>(null);
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => cancel.current?.(), []);

  const grab = (task: Task, start: ReactPointerEvent) => {
    if (start.pointerType !== "mouse" || start.button !== 0 || task.status === "done") return;
    cancel.current?.();
    const listening = new AbortController();
    let current: Drag | null = null;

    const end = () => {
      listening.abort();
      cancel.current = null;
      document.body.classList.remove("cursor-grabbing", "select-none");
      setDrag(null);
    };
    cancel.current = end;

    const { signal } = listening;
    window.addEventListener("pointermove", (event) => {
      if (event.buttons === 0) return end();
      if (!current && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) < SLACK) return;
      const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-day]");
      const day = over?.dataset.day ?? null;
      if (!current) document.body.classList.add("cursor-grabbing", "select-none");
      if (!current || current.day !== day) {
        current = { task, day };
        setDrag(current);
      }
      const place = () => ghost.current?.style.setProperty("translate", `${event.clientX + 12}px ${event.clientY + 12}px`);
      place();
      // The first move draws it; it exists a frame later.
      requestAnimationFrame(place);
    }, { signal });
    window.addEventListener("pointerup", () => {
      const dropped = current;
      end();
      if (!dropped) return;
      // The browser may still send a click to what the press began on.
      const swallow = (event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", swallow, true));
      if (dropped.day && dropped.day !== task.due) onDrop(task, dropped.day);
    }, { signal });
    window.addEventListener("pointercancel", end, { signal });
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && current) end();
    }, { signal });
  };

  return { drag, ghost, grab };
}
