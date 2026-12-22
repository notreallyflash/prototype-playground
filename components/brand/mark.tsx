import { cn } from "@/lib/utils";

/**
 * Trail's mark: three dots and a blaze, a trail leading somewhere. Drawn in
 * currentColor, so the signal colour comes from the parent.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 38 14"
      aria-hidden="true"
      focusable="false"
      className={cn("h-[0.7rem] w-[1.9rem] shrink-0", className)}
    >
      <circle cx="3" cy="7" r="2.2" fill="currentColor" opacity=".45" />
      <circle cx="12" cy="7" r="2.2" fill="currentColor" opacity=".7" />
      <circle cx="21" cy="7" r="2.2" fill="currentColor" />
      <rect x="28" y="1.5" width="8" height="11" rx="1.5" fill="currentColor" />
    </svg>
  );
}

/** The mark and "Trail" in the display face. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-xl font-[650] tracking-[-0.03em]", className)}>
      <Mark className="text-signal" />
      Trail
    </span>
  );
}
