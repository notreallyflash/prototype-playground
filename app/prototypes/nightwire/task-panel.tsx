"use client";

import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import theme from "@/components/nightwire/theme.module.css";
import { themed, useLook } from "@/components/nightwire/use-look";
import { useMediaQuery } from "./use-media-query";

type TaskPanelProps = { open: boolean; onClose: () => void; onClosed: () => void; children: ReactNode };

/** The edit sheet: a side panel from lg: up, a bottom sheet below. It opens outside the page's tree, so it carries the theme itself. */
export function TaskPanel({ open, onClose, onClosed, children }: TaskPanelProps) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const [look] = useLook();
  const { className, style } = themed(look);
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()} onOpenChangeComplete={(next) => !next && onClosed()}>
      <SheetContent
        side={wide ? "right" : "bottom"}
        showCloseButton={false}
        style={style}
        className={cn(className, theme.raised, "gap-0 motion-reduce:transition-none", wide ? "w-full sm:max-w-md" : "max-h-[90dvh]")}
      >
        <div className="flex shrink-0 items-center justify-between border-b py-2 pr-2 pl-4">
          <SheetTitle className="font-(family-name:--nw-font) text-lg font-bold">Edit task</SheetTitle>
          <SheetClose render={<Button variant="ghost" size="icon" className="size-11" />}>
            <XIcon aria-hidden />
            <span className="sr-only">Close</span>
          </SheetClose>
        </div>
        <div className="overflow-y-auto px-4 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
