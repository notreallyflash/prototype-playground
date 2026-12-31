// What the gallery's two kinds of card share, so a prototype and a project
// answer the pointer, a finger and the keyboard in the same way (C-37).

export const CARD =
  "group flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-[border-color,background-color,box-shadow] duration-200 ease-out-quart hover:border-[color-mix(in_oklch,var(--signal)_55%,var(--border))] hover:bg-muted hover:shadow-lg active:border-signal active:bg-muted motion-reduce:transition-none";

/** The cover grows a little under the pointer: the card is alive, the layout doesn't move. */
export const COVER_MOTION =
  "transition-transform duration-500 ease-out-quart group-hover:scale-[1.04] group-active:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-active:scale-100";
