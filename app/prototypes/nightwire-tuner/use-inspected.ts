"use client";

import { useEffect, useState } from "react";
import { TEXT_IN, VARIANTS } from "./elements.mjs";
import type { ElementInfo } from "./types";

/** Read from the page, not worked out: the variant it is in, its size, and its text's contrast. */
export type Inspected = { variant: string | null; width: number; height: number; contrast: number | null };

/** Colours fade for 200ms after a change; read before that, contrast would be wrong. */
const SETTLED_MS = 300;

export function useInspected(stage: HTMLElement | null, element: ElementInfo | null): Inspected | null {
  const [seen, setSeen] = useState<{ id: string; value: Inspected } | null>(null);

  useEffect(() => {
    if (!stage || !element) return;
    let watched: Element | null = null;
    let timer = 0;
    const read = () => {
      const found = stage.querySelector<HTMLElement>(element.selector);
      if (found !== watched) {
        sizes.disconnect();
        if (found) sizes.observe(found);
        watched = found;
      }
      const value = found && inspect(found, element);
      setSeen((old) => {
        if (!value) return null;
        const next = { id: element.id, value };
        return JSON.stringify(old) === JSON.stringify(next) ? old : next;
      });
    };
    const soon = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(read);
      window.clearTimeout(timer);
      timer = window.setTimeout(read, SETTLED_MS);
    };
    const sizes = new ResizeObserver(soon);
    let frame = 0;
    // The style sheet, tasks and pressed states are all inside the stage; the theme is a class on <html>.
    const changes = new MutationObserver(soon);
    changes.observe(stage, { subtree: true, childList: true, characterData: true, attributeFilter: ["style", "aria-pressed", "aria-checked"] });
    changes.observe(document.documentElement, { attributeFilter: ["class"] });
    stage.addEventListener("change", soon);
    soon();
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      sizes.disconnect();
      changes.disconnect();
      stage.removeEventListener("change", soon);
    };
  }, [stage, element]);

  return element && seen?.id === element.id ? seen.value : null;
}

function inspect(found: HTMLElement, { part }: ElementInfo): Inspected {
  const { width, height } = found.getBoundingClientRect();
  const text = part === "check" ? found.querySelector("svg") : part === "block" || found.matches(":disabled") ? null : TEXT_IN[part] ? found.querySelector(`:scope${TEXT_IN[part]}`) : found;
  return {
    variant: VARIANTS[part].find(({ selector }) => found.matches(selector))?.id ?? null,
    width: Math.round(width),
    height: Math.round(height),
    contrast: text && contrast(getComputedStyle(text).color, getComputedStyle(found, "::after").backgroundColor),
  };
}

let context: CanvasRenderingContext2D | null = null;

/** Any CSS colour as sRGB, by painting it. Null if it can't be read or isn't opaque. */
function rgb(colour: string): number[] | null {
  context ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = colour;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
  return a === 255 ? [r, g, b] : null;
}

/** WCAG contrast, rounded down so 4.49 never reads as 4.5. */
function contrast(a: string, b: string): number | null {
  const [light, dark] = [rgb(a), rgb(b)].map((colour) => colour && luminance(colour)).sort((x, y) => (y ?? 0) - (x ?? 0));
  return light === null || dark === null ? null : Math.floor(((light + 0.05) / (dark + 0.05)) * 10) / 10;
}

function luminance(colour: number[]) {
  const [r, g, b] = colour.map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
