import { part } from "@/components/nightwire/part";
import theme from "@/components/nightwire/theme.module.css";
import { cn } from "@/lib/utils";
import { COLUMNS, MAIN, RAIL } from "./columns";

/** The board's shape until the browser says what day it is and which tasks it holds. */
export function BoardSkeleton() {
  return (
    <div aria-busy="true" className={COLUMNS}>
      <div className={RAIL}>
        <div className="flex min-h-11 items-center">
          <h1 className="text-3xl leading-none font-bold tracking-tight sm:text-5xl lg:text-4xl">Nightwire</h1>
        </div>
        <div aria-hidden className="grid grid-cols-7">
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} className="px-1 pt-1.5 pb-1 sm:px-2 sm:pt-3 sm:pb-2 lg:px-1">
              <div className={cn(theme.stack, "border-b border-input")} />
              <div className="h-10" />
            </div>
          ))}
        </div>
      </div>
      <div className={MAIN}>
        <p role="status" className="sr-only">Loading your tasks</p>
        <div aria-hidden className="h-12 bg-card" />
        <ul aria-hidden className="flex flex-col gap-1.5 pt-14 motion-safe:animate-pulse">
          {Array.from({ length: 5 }, (_, index) => <li key={index} {...part("row", "[--fill:var(--card)] [--line:var(--card)]")} />)}
        </ul>
      </div>
    </div>
  );
}
