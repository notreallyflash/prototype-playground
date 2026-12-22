import { cn } from "@/lib/utils";
import type { StockStatus } from "./types.mjs";

export const STATUS_WORDS: Record<StockStatus, string> = { "in-stock": "In stock", low: "Low", out: "Out" };

/**
 * Status as a word and a small shape (D-19, plan §7): a filled dot, a half
 * dot, an empty ring. Only "Out" has a colour, the destructive red. The
 * signal colour is never a status.
 */
export function StatusMark({ status, className }: { status: StockStatus; className?: string }) {
  return (
    <span
      data-status={status}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap",
        status === "out" ? "font-medium text-destructive" : status === "low" ? "text-foreground" : "text-muted-foreground",
        className,
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 10 10" className="size-2.5 shrink-0">
        {status === "in-stock" && <circle cx="5" cy="5" r="4" fill="currentColor" />}
        {status === "low" && (
          <>
            <circle cx="5" cy="5" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M5 1.5a3.5 3.5 0 0 0 0 7z" fill="currentColor" />
          </>
        )}
        {status === "out" && <circle cx="5" cy="5" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />}
      </svg>
      {STATUS_WORDS[status]}
    </span>
  );
}
