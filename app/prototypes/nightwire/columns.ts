// The board's two columns from lg: up, shared with its loading state. Below that they stack.
export const COLUMNS = "flex flex-col gap-3 sm:gap-6 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-14";
/** Stays in view while the list scrolls, so a task can be dropped on a day from anywhere. The padding is room for focus outlines. */
export const RAIL =
  "flex min-w-0 flex-col gap-3 sm:gap-6 lg:sticky lg:top-0 lg:-mx-2 lg:-mt-8 lg:max-h-dvh lg:overflow-y-auto lg:px-2 lg:pt-8 lg:pb-6 lg:[scrollbar-width:none]";
export const MAIN = "flex min-w-0 flex-col gap-3 sm:gap-6";
