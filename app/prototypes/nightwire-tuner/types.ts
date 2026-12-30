import type { FontId, Look, PartId, Shape } from "@/components/nightwire/look.mjs";

export type TokenId = "accent" | "ink" | "text" | "quiet" | "ground" | "panel" | "muted" | "line" | "medium" | "overdue";
/** One of the design system's colours, or a fixed "#rrggbb". */
export type Colour = TokenId | `#${string}`;

export type NumberProp = "size" | "corner" | "minWidth" | "fontSize" | "tracking" | "padX" | "gap" | "lineWidth" | "glow" | "shadow";
export type ColourProp = "fill" | "text" | "line";

/** What can be set on a component, a variant or one element. Anything absent is inherited. */
export type Style = Partial<
  Record<NumberProp, number> & Record<ColourProp, Colour> & { shape: Shape; font: FontId; weight: 500 | 700; caps: boolean }
>;
export type Prop = keyof Style;

/** Who a change reaches: every component of the kind, one variant of it, or the selected element only. */
export type Scope = "all" | "variant" | "one";

/**
 * Styles on top of the look, by component, by variant ("button.danger") and
 * by element ("button.save"). A component's own shape, corner and height
 * live in the look instead, because Nightwire reads those.
 */
export type Design = { all: Partial<Record<PartId, Style>>; variant: Record<string, Style>; one: Record<string, Style> };

/** Everything the workbench edits, and what one undo step restores. */
export type Doc = {
  look: Look;
  design: Design;
  /** The look last chosen whole: a preset, a saved look or a random one. Resetting a component goes back to it. */
  start: Look;
};

export type Variant = { id: string; label: string; selector: string; base: Style };
/** `variant` is set for week blocks, which stand for a kind of task and not for one element. */
export type ElementInfo = { id: string; part: PartId; label: string; selector: string; variant?: string };

export type HistoryEntry = { doc: Doc; label: string; key: string | null; at: number };
export type History = { past: HistoryEntry[]; future: HistoryEntry[] };

export type SavedLook = { name: string; doc: Doc };
