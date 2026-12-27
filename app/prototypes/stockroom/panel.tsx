"use client";

import { XIcon } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "./use-media-query";
import { usePressGuard } from "./use-press-guard";

type PanelProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  /** Where focus returns on close; by default, the element that had it. */
  returnFocus?: RefObject<HTMLElement | null>;
  busy?: boolean;
  children: ReactNode;
};

/**
 * Stockroom's sheets: a side panel from lg: up, a bottom sheet below (the
 * control panel's pattern), with a 44px close button. The transition is off
 * with reduced motion.
 */
export function Panel({ open, onClose, title, description, returnFocus, busy, children }: PanelProps) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const guard = usePressGuard();
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side={wide ? "right" : "bottom"}
        showCloseButton={false}
        finalFocus={returnFocus}
        {...guard}
        // Held down, Enter repeats: it presses once, not again on whatever has focus next.
        onKeyDownCapture={(event) => event.key === "Enter" && event.repeat && event.preventDefault()}
        className={wide ? "w-full gap-0 motion-reduce:transition-none sm:max-w-md" : "max-h-[90dvh] gap-0 rounded-t-2xl motion-reduce:transition-none"}
      >
        <div className="flex items-start justify-between gap-2 border-b py-2 pr-2 pl-4">
          <div className="flex min-w-0 flex-col gap-1 py-2">
            <SheetTitle tabIndex={-1} data-sheet-title className="font-display text-xl leading-tight font-[650] [overflow-wrap:anywhere]">{title}</SheetTitle>
            {description !== undefined && <SheetDescription className="annotation">{description}</SheetDescription>}
          </div>
          <SheetClose render={<Button variant="ghost" size="icon" className="size-11 shrink-0" />}>
            <XIcon />
            <span className="sr-only">Close</span>
          </SheetClose>
        </div>
        <div className="flex flex-col gap-7 overflow-y-auto px-4 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]" aria-busy={busy || undefined}>
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
