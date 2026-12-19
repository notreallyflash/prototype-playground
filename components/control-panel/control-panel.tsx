"use client";

import { useId, useState, type ReactNode } from "react";
import {
  ChevronUpIcon,
  RotateCcwIcon,
  ShuffleIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type ControlPanelLayoutProps = {
  /** The thing being tuned. Never covered by the panel on desktop. */
  stage: ReactNode;
  /** The controls themselves. Rendered in the side panel and on mobile. */
  controls: ReactNode;
  onReset: () => void;
  onRandomize: () => void;
  /**
   * How controls appear below `lg:`.
   * - "sheet" (default, the brief's rule): an overlay bottom sheet.
   * - "drawer": an in-flow drawer; the stage shrinks instead of being
   *   covered. Opt in only when the user must watch the stage while tuning,
   *   and record why in the prototype's HOW_IT_WORKS.md.
   */
  mobile?: "sheet" | "drawer";
};

/**
 * Shared layout for any prototype with knobs: a side panel from `lg:` up and
 * a bottom bar below it. Reset and Randomize are always visible.
 */
export function ControlPanelLayout({
  stage,
  controls,
  onReset,
  onRandomize,
  mobile = "sheet",
}: ControlPanelLayoutProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {stage}
      </div>

      <aside
        aria-label="Controls"
        className="hidden w-80 shrink-0 flex-col border-l lg:flex"
      >
        <div className="flex-1 overflow-y-auto p-4">{controls}</div>
        <div className="grid grid-cols-2 gap-2 border-t p-4">
          <Button variant="outline" className="h-11" onClick={onReset}>
            <RotateCcwIcon />
            Reset
          </Button>
          <Button variant="secondary" className="h-11" onClick={onRandomize}>
            <ShuffleIcon />
            Randomize
          </Button>
        </div>
      </aside>

      {mobile === "drawer" ? (
        <MobileDrawer
          controls={controls}
          onReset={onReset}
          onRandomize={onRandomize}
        />
      ) : (
        <MobileSheet
          controls={controls}
          onReset={onReset}
          onRandomize={onRandomize}
        />
      )}
    </div>
  );
}

type MobileProps = Pick<
  ControlPanelLayoutProps,
  "controls" | "onReset" | "onRandomize"
>;

const triggerClass =
  "flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-2.5 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:bg-muted sm:justify-start";

/** Icon-only below `sm:`, labelled from `sm:` up; always has an accessible name. */
function ControlsLabel() {
  return (
    <>
      <SlidersHorizontalIcon className="size-4" />
      <span className="sr-only sm:not-sr-only">Controls</span>
    </>
  );
}

function MobileBar({
  trigger,
  onReset,
  onRandomize,
}: Omit<MobileProps, "controls"> & { trigger: ReactNode }) {
  return (
    <div className="flex items-center gap-1 px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
      {trigger}
      <div className="flex-1" />
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label="Reset"
        onClick={onReset}
      >
        <RotateCcwIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label="Randomize"
        onClick={onRandomize}
      >
        <ShuffleIcon />
      </Button>
    </div>
  );
}

function MobileSheet({ controls, onReset, onRandomize }: MobileProps) {
  return (
    <div data-thumbnail-hide className="shrink-0 border-t lg:hidden">
      <MobileBar
        onReset={onReset}
        onRandomize={onRandomize}
        trigger={
          <Sheet>
            <SheetTrigger className={triggerClass}>
              <ControlsLabel />
            </SheetTrigger>
            <SheetContent
              side="bottom"
              showCloseButton={false}
              className="max-h-[75dvh]"
            >
              <SheetHeader className="flex-row items-center justify-between py-2 pr-2">
                <SheetTitle>Controls</SheetTitle>
                <SheetClose
                  render={
                    <Button variant="ghost" size="icon" className="size-11" />
                  }
                >
                  <XIcon />
                  <span className="sr-only">Close</span>
                </SheetClose>
              </SheetHeader>
              <div className="overflow-y-auto px-4">{controls}</div>
              <div className="grid grid-cols-2 gap-2 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <Button variant="outline" className="h-11" onClick={onReset}>
                  <RotateCcwIcon />
                  Reset
                </Button>
                <Button
                  variant="secondary"
                  className="h-11"
                  onClick={onRandomize}
                >
                  <ShuffleIcon />
                  Randomize
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        }
      />
    </div>
  );
}

function MobileDrawer({ controls, onReset, onRandomize }: MobileProps) {
  const [open, setOpen] = useState(false);
  const drawerId = useId();

  return (
    <div data-thumbnail-hide className="shrink-0 border-t lg:hidden">
      <MobileBar
        onReset={onReset}
        onRandomize={onRandomize}
        trigger={
          <button
            type="button"
            aria-expanded={open}
            aria-controls={drawerId}
            onClick={() => setOpen((o) => !o)}
            className={triggerClass}
          >
            <ControlsLabel />
            <ChevronUpIcon
              className={cn(
                "hidden size-4 text-muted-foreground transition-transform duration-300 ease-out motion-reduce:transition-none sm:block",
                open && "rotate-180",
              )}
            />
          </button>
        }
      />
      {/* 0fr → 1fr animates height open and closed without measuring. */}
      <div
        id={drawerId}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="max-h-[40dvh] overflow-y-auto border-t px-4 py-4">
            {controls}
          </div>
        </div>
      </div>
    </div>
  );
}
