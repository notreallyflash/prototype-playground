import { useLayoutEffect, useState, type RefObject } from "react";

/** The width of the time axis. */
export const AXIS_PX = 56;

const OFF = { on: false, headHeight: 0, before: false, after: false, right: 0, bottom: 0 };

/**
 * Whether the calendar scrolls inside itself: on when the columns at their minimum width
 * (plus the axis) are wider than the calendar. Also measures, for the scroll area, the
 * pinned header's height, which sides have rooms out of view, and the scrollbars' sizes.
 */
export function useScrollMode(
  count: number,
  minColumnPx: number | undefined,
  { section, scroller, head }: { section: RefObject<HTMLElement | null>; scroller: RefObject<HTMLDivElement | null>; head: RefObject<HTMLDivElement | null> },
) {
  const needed = minColumnPx ? AXIS_PX + count * minColumnPx : 0;
  const [state, setState] = useState(OFF);

  useLayoutEffect(() => {
    const area = scroller.current;
    if (!section.current || !area || !head.current) return;
    const check = () => {
      const on = needed > 0 && (section.current?.clientWidth ?? 0) < needed;
      const next = !on
        ? OFF
        : {
            on,
            headHeight: head.current?.offsetHeight ?? 0,
            before: area.scrollLeft > 1,
            after: area.scrollLeft + area.clientWidth < area.scrollWidth - 1,
            right: area.offsetWidth - area.clientWidth,
            bottom: area.offsetHeight - area.clientHeight,
          };
      setState((current) => ((Object.keys(next) as (keyof typeof next)[]).every((key) => current[key] === next[key]) ? current : next));
    };
    // Runs once as it starts, before the first paint.
    const observer = new ResizeObserver(check);
    for (const element of [section.current, area, head.current]) observer.observe(element);
    area.addEventListener("scroll", check, { passive: true });
    return () => {
      observer.disconnect();
      area.removeEventListener("scroll", check);
    };
  }, [needed, section, scroller, head]);

  return { ...state, bar: { right: state.right, bottom: state.bottom }, needed };
}
