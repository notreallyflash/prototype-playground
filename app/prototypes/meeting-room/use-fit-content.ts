import { useLayoutEffect, type RefObject } from "react";

/**
 * Show a block's time range only where it fits whole (else its start time), hide a
 * booker's name that does not fit whole, and in 30-minute blocks drop "Yours",
 * then "Ended", until the title and time fit (the state stays visible in the fill and
 * outline, and in the accessible name). Runs when the blocks change, when the calendar
 * changes size (a resize), and when the
 * web font has loaded; not on every render.
 */
export function useFitContent(body: RefObject<HTMLDivElement | null>, content: string) {
  useLayoutEffect(() => {
    const root = body.current;
    if (!root) return;
    const over = (element: Element | null) => !!element && element.scrollWidth > element.clientWidth + 1;
    const fit = () => {
      root.querySelectorAll<HTMLElement>("[data-range]").forEach((range) => {
        const start = range.nextElementSibling as HTMLElement | null;
        range.hidden = false;
        if (start) start.hidden = true;
        if (start && over(range.parentElement)) {
          range.hidden = true;
          start.hidden = false;
        }
      });
      root.querySelectorAll<HTMLElement>("[data-who]").forEach((name) => {
        name.hidden = false;
        if (over(name.parentElement) || over(name)) name.hidden = true;
      });
      root.querySelectorAll<HTMLElement>("[data-compact]").forEach((block) => {
        const content = block.firstElementChild;
        const title = content?.firstElementChild ?? null;
        const tags = ["yours", "ended"]
          .map((tag) => block.querySelector<HTMLElement>(`[data-tag="${tag}"]`))
          .filter((tag): tag is HTMLElement => !!tag);
        tags.forEach((tag) => (tag.hidden = false));
        for (const tag of tags) {
          if (!over(title) && !over(content)) break;
          tag.hidden = true;
        }
      });
    };
    fit();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => fit()) : null;
    observer?.observe(root);
    if (!observer) window.addEventListener("resize", fit);
    const fonts = document.fonts;
    fonts?.addEventListener?.("loadingdone", fit);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", fit);
      fonts?.removeEventListener?.("loadingdone", fit);
    };
  }, [body, content]);
}
