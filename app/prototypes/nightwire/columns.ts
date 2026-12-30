// The board's two columns from lg: up, shared with its loading state. Below that they stack.
// On a wide screen the week grows until its days and a few projects have room; the list takes the rest.
export const COLUMNS = "flex flex-col gap-3 sm:gap-6 lg:grid lg:grid-cols-[clamp(20rem,27vw,24rem)_minmax(0,1fr)] lg:items-start lg:gap-14";
/** Stays in view while the list scrolls, so a task can be dropped on a day from anywhere. Below Trail's header, where there is one. The padding is room for focus outlines. */
export const RAIL =
  "flex min-w-0 flex-col gap-3 sm:gap-6 lg:sticky lg:top-(--trail-header) lg:-mx-2 lg:-mt-8 lg:max-h-[calc(100dvh-var(--trail-header))] lg:overflow-y-auto lg:px-2 lg:pt-8 lg:pb-6 lg:[scrollbar-width:none]";
export const MAIN = "flex min-w-0 flex-col gap-3 sm:gap-6";
