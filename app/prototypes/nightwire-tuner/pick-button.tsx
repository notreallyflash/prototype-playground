import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** One choice in the panel, with Trail's selected state. */
export function PickButton({ selected, className, ...props }: ComponentProps<"button"> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "min-h-11 rounded-lg border px-3 text-left text-sm transition-colors",
        selected ? "border-signal shadow-[inset_0_0_0_1px_var(--signal)]" : "hover:bg-muted active:bg-muted",
        className,
      )}
      {...props}
    />
  );
}
