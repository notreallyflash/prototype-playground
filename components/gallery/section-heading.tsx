import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Whether what is under a heading runs in Trail or is only described here:
 * the one distinction the gallery must never blur. A filled mark runs; a
 * hollow one is described. The words say it too, so colour is never the cue.
 */
export function KindMark({ runs, children, className }: { runs: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn("annotation inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-foreground", className)}>
      <span aria-hidden className={cn("size-2 rounded-full border border-foreground", runs && "bg-foreground")} />
      {children}
    </span>
  );
}

/** A gallery section's heading: its name, what is in it, and whether those things run here. */
export function SectionHeading({ id, title, description, runs, kind }: { id: string; title: string; description: string; runs: boolean; kind: string }) {
  return (
    <div className="flex flex-col gap-2 border-t pt-5 sm:flex-row sm:items-baseline sm:gap-x-5">
      <h2 id={id} className="shrink-0 scroll-mt-6 font-display text-2xl leading-none font-[650] sm:text-[1.75rem]">
        {title}
      </h2>
      <p className="max-w-xl text-sm text-pretty text-muted-foreground">{description}</p>
      <KindMark runs={runs} className="sm:ml-auto">
        {kind}
      </KindMark>
    </div>
  );
}
