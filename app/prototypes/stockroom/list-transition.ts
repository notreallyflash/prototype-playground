import { flushSync } from "react-dom";

/** The list change being shown, if any. */
let moving: ViewTransition | null = null;

type Spot = { element: HTMLElement; box: DOMRect };

const isIn = ({ box }: Spot, x: number, y: number) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

// While the browser takes its pictures, longer with a long list, it shows a
// still page and sends every press to <html>. Each click then goes to the
// button that was in the picture, wherever the change has put it since, unless
// it is gone.
/** How many changes are in that moment. */
let still = 0;
/** What could be pressed when the last change began. */
let spots: Spot[] = [];
/** A press that began in that moment. It may end after it, and its click then goes to <html> too. */
let held: { x: number; y: number } | null = null;
const kept: { element: HTMLElement; event: MouseEvent }[] = [];
let watching = false;

/** One at a time: each click counts on what the one before it changed, so it waits for that. */
function handOn() {
  while (still === 0 && kept.length > 0) {
    const { element, event } = kept.shift()!;
    if (!element.isConnected) continue;
    const { clientX, clientY, detail, ctrlKey, metaKey, shiftKey, altKey } = event;
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, clientX, clientY, detail, ctrlKey, metaKey, shiftKey, altKey }));
  }
  if (still === 0 && !held) watch(false);
}

const onDown = (event: PointerEvent) => {
  held = still > 0 && event.target === document.documentElement ? { x: event.clientX, y: event.clientY } : null;
};
const onCancel = () => {
  held = null;
};
const onClick = (event: MouseEvent) => {
  // One that is being handed on: the next waits until it has been dealt with.
  if (!event.isTrusted) return;
  const from = held;
  held = null;
  if (event.target === document.documentElement && (still > 0 || from)) {
    const { clientX: x, clientY: y } = event;
    const spot = spots.find((s) => isIn(s, x, y));
    if (spot && (!from || isIn(spot, from.x, from.y))) kept.push({ element: spot.element, event });
    event.stopImmediatePropagation();
  }
  handOn();
};

function watch(on: boolean) {
  if (on === watching) return;
  watching = on;
  const change = on ? window.addEventListener : window.removeEventListener;
  change("pointerdown", onDown as EventListener, true);
  change("pointercancel", onCancel, true);
  change("click", onClick as EventListener, true);
}

/**
 * Applies a list change inside a view transition, so rows slide to their new
 * places instead of popping (as the gallery does). Instant where unsupported
 * or with reduced motion. The rest of the page can be used meanwhile
 * (stockroom.module.css).
 */
export function withViewTransition(update: () => void) {
  if (typeof document.startViewTransition !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  still++;
  spots = [...document.querySelectorAll<HTMLElement>("button, a")].map((element) => ({ element, box: element.getBoundingClientRect() }));
  watch(true);
  const transition = document.startViewTransition(() => flushSync(update));
  moving = transition;
  // A newer transition (the next keystroke) or a hidden tab skips this one,
  // which rejects `ready`. The update itself still runs; other errors surface.
  transition.ready.catch((error: unknown) => {
    if (!(error instanceof DOMException && (error.name === "AbortError" || error.name === "InvalidStateError"))) throw error;
  });
  void Promise.allSettled([transition.ready, transition.updateCallbackDone]).then(() => {
    still--;
    handOn();
  });
}

/** Shows the list as it is now: rows still sliding would be drawn over a sheet. */
export const endTransition = () => moving?.skipTransition();
