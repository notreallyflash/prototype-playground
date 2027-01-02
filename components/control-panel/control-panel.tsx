"use client";

import { useId, useState, type ReactNode } from "react";
import {
  ChevronUpIcon,
  RotateCcwIcon,
  ShuffleIcon,
  SlidersHorizontalIcon,
  Undo2Icon,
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
  /** With it, Undo stands beside Reset and Randomize, which can both lose work. */
  onUndo?: () => void;
  canUndo?: boolean;
  /** Below `sm:`, the bar shows a word under each icon instead of the icon alone. */
  barLabels?: boolean;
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
  onUndo,
  canUndo = false,
  barLabels = false,
  mobile = "sheet",
}: ControlPanelLayoutProps) {
  const bar = { onReset, onRandomize, onUndo, canUndo, barLabels };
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
        {/* Three buttons have 287px between them. Their words are some 8px wider
            on Linux than on Windows, which left Randomize 5px past the panel's
            edge there: with Undo, the row's gaps and side padding are tighter, so
            it fits with room to spare on both. Randomize takes what is left. */}
        <div className={cn("grid border-t p-4", onUndo ? "grid-cols-[auto_auto_1fr] gap-1.5" : "grid-cols-2 gap-2")}>
          {onUndo && (
            <Button variant="outline" className="h-11 px-1.5" disabled={!canUndo} focusableWhenDisabled onClick={onUndo}>
              <Undo2Icon />
              Undo
            </Button>
          )}
          <Button className={cn("h-11", onUndo && "px-1.5")} onClick={onReset}>
            <RotateCcwIcon />
            Reset
          </Button>
          <Button variant="signal" className={cn("h-11", onUndo && "px-1.5")} onClick={onRandomize}>
            <ShuffleIcon />
            Randomize
          </Button>
        </div>
      </aside>

      {mobile === "drawer" ? (
        <MobileDrawer controls={controls} {...bar} />
      ) : (
        <MobileSheet controls={controls} {...bar} />
      )}
    </div>
  );
}

type MobileProps = Pick<
  ControlPanelLayoutProps,
  "controls" | "onReset" | "onRandomize" | "onUndo" | "canUndo" | "barLabels"
>;

const triggerClass =
  "flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors hover:bg-muted active:bg-muted sm:justify-start";

/** With `barLabels`, below `sm:`: the word under its icon, as in the header's way back. */
const stackedClass = "h-11 w-auto min-w-11 flex-col gap-1 px-1 text-[0.6875rem] leading-none sm:flex-row sm:gap-2 sm:px-2.5 sm:text-sm";

/** Icon-only below `sm:` unless `barLabels`, labelled from `sm:` up; always has an accessible name. */
function ControlsLabel({ barLabels }: { barLabels?: boolean }) {
  return (
    <>
      <SlidersHorizontalIcon className="size-4" />
      <span className={cn(!barLabels && "sr-only sm:not-sr-only")}>Controls</span>
    </>
  );
}

function MobileBar({
  trigger,
  onReset,
  onRandomize,
  onUndo,
  canUndo,
  barLabels,
}: Omit<MobileProps, "controls"> & { trigger: ReactNode }) {
  return (
    <div className="flex items-center gap-1 px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
      {trigger}
      <div className="flex-1" />
      {onUndo && (
        <Button
          variant="ghost"
          size="icon"
          className={cn("size-11", barLabels && stackedClass)}
          aria-label="Undo"
          disabled={!canUndo}
          focusableWhenDisabled
          onClick={onUndo}
        >
          <Undo2Icon />
          {barLabels && "Undo"}
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        className={cn("size-11", barLabels && stackedClass)}
        aria-label="Reset"
        onClick={onReset}
      >
        <RotateCcwIcon />
        {barLabels && "Reset"}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className={cn("size-11", barLabels && stackedClass)}
        aria-label="Randomize"
        onClick={onRandomize}
      >
        <ShuffleIcon />
        {barLabels && "Randomize"}
      </Button>
    </div>
  );
}

function MobileSheet({ controls, ...bar }: MobileProps) {
  const { onReset, onRandomize, barLabels } = bar;
  return (
    <div data-thumbnail-hide className="shrink-0 border-t lg:hidden">
      <MobileBar
        {...bar}
        trigger={
          <Sheet>
            <SheetTrigger className={cn(triggerClass, barLabels && stackedClass)}>
              <ControlsLabel barLabels={barLabels} />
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
                <Button className="h-11" onClick={onReset}>
                  <RotateCcwIcon />
                  Reset
                </Button>
                <Button
                  variant="signal"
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

function MobileDrawer({ controls, ...bar }: MobileProps) {
  const { barLabels } = bar;
  const [open, setOpen] = useState(false);
  const drawerId = useId();

  return (
    <div data-thumbnail-hide className="shrink-0 border-t lg:hidden">
      <MobileBar
        {...bar}
        trigger={
          <button
            type="button"
            aria-expanded={open}
            aria-controls={drawerId}
            onClick={() => setOpen((o) => !o)}
            className={cn(triggerClass, barLabels && stackedClass)}
          >
            <ControlsLabel barLabels={barLabels} />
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
