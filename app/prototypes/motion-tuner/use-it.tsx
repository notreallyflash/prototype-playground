"use client";

import { useState } from "react";
import { CodeIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { CodeBlock } from "./code-block";
import { cssFor, scriptFor, tailwindFor, USES } from "./snippets.mjs";
import { STACKED } from "./stacked";
import { TabButton } from "./tab-button";
import type { MotionSettings } from "./types";
import { UseDemo } from "./use-demo";
import { ValueList } from "./value-list";

/** The way out: the tuned easing in a real place, as code to paste. */
export function UseIt({ settings }: { settings: MotionSettings }) {
  const [open, setOpen] = useState(false);
  const [use, setUse] = useState(USES[0]);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Button className={cn(STACKED, "shrink-0 sm:px-4")} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <CodeIcon />
        Use it
      </Button>
      <SheetContent showCloseButton={false} className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <div className="flex items-start gap-2 border-b py-3 pr-2 pl-4">
          <div className="flex-1 pt-1">
            <SheetTitle className="font-display text-lg font-[650]">Use it in your project</SheetTitle>
            <SheetDescription>Copy a value into code you have, or start from an example.</SheetDescription>
          </div>
          <SheetClose render={<Button variant="ghost" className="size-11" />}>
            <XIcon />
            <span className="sr-only">Close</span>
          </SheetClose>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <ValueList settings={settings} />
          <h2 className="pt-3 font-medium">See it on an example</h2>
          <div role="group" aria-label="What should move" className="grid grid-cols-4 gap-2">
            {USES.map((one) => (
              <TabButton key={one.id} pressed={one === use} onClick={() => setUse(one)}>
                {one.label}
              </TabButton>
            ))}
          </div>
          <UseDemo key={use.id} use={use.id} settings={settings} />
          <p className="text-muted-foreground">{use.what} Rename the class to match yours.</p>
          <CodeBlock name="CSS" code={cssFor(use.id, settings)} />
          <h2 className="pt-3 font-medium">Not writing plain CSS?</h2>
          <CodeBlock name="JavaScript" code={scriptFor(settings)} />
          <CodeBlock name="Tailwind CSS 4" code={tailwindFor(settings)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
