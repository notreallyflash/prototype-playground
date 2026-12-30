import type { ComponentProps } from "react";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The browser's own select with Trail's arrow, so every dropdown looks the
 * same in every browser. `className` is for the box around it.
 */
export function NativeSelect({ label, className, children, ...props }: Omit<ComponentProps<"select">, "aria-label"> & { label: string }) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <select
        aria-label={label}
        className="h-11 w-full appearance-none rounded-xl border border-input bg-card pr-9 pl-3 text-base transition-colors hover:border-[color-mix(in_oklch,var(--foreground)_35%,var(--border))] active:bg-muted sm:text-sm"
        {...props}
      >
        {children}
      </select>
      <ChevronDownIcon aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
