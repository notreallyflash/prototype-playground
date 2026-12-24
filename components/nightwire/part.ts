import { cn } from "@/lib/utils";
import type { PartId } from "./look.mjs";
import theme from "./theme.module.css";

/**
 * Makes an element one of the shaped components. Its colours come from two
 * custom properties on the same element, --fill and --line, because the shape
 * is drawn behind it, not by its own background and border.
 */
export const part = (id: PartId, ...classes: Parameters<typeof cn>) => ({
  "data-part": id,
  className: cn(theme.part, theme[id], ...classes),
});
