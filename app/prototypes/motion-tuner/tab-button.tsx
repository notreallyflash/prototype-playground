import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** One choice in a short row, marked with the double signal border. */
export function TabButton({ pressed, className, ...props }: Omit<ComponentProps<"button">, "type"> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "min-h-11 rounded-lg border px-1 text-sm transition-[color,background-color,border-color,box-shadow] duration-200 ease-out-quart hover:bg-muted active:bg-muted motion-reduce:transition-none",
        pressed ? "border-signal shadow-[inset_0_0_0_1px_var(--signal)]" : "text-muted-foreground hover:text-foreground active:text-foreground",
        className,
      )}
      {...props}
    />
  );
}
