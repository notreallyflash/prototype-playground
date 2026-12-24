"use client";

import { Menu } from "@base-ui/react/menu";
import type { ReactElement, ReactNode } from "react";
import theme from "@/components/nightwire/theme.module.css";
import { themed, useLook } from "@/components/nightwire/use-look";
import { shortWeekday, dayOfMonth } from "@/components/nightwire/dates.mjs";
import { cn } from "@/lib/utils";
import { rescheduleDays } from "./tasks.mjs";

type RescheduleMenuProps = {
  today: string;
  /** the button that opens it */
  trigger: ReactElement;
  children: ReactNode;
  onPick: (day: string | null) => void;
  /** opens the date field; without it only the quick days are offered */
  onOther?: () => void;
};

const ITEM =
  "flex min-h-11 cursor-pointer items-center justify-between gap-6 px-4 text-base outline-hidden select-none data-highlighted:bg-muted active:bg-muted forced-colors:data-highlighted:outline-2 forced-colors:data-highlighted:-outline-offset-2 forced-colors:data-highlighted:outline-solid";

/** Moves late tasks to a day in two presses. It opens outside the page's tree, so it carries the theme itself. */
export function RescheduleMenu({ today, trigger, children, onPick, onOther }: RescheduleMenuProps) {
  const [look] = useLook();
  const { className, style } = themed(look);
  return (
    <Menu.Root>
      <Menu.Trigger render={trigger}>{children}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} collisionPadding={16} className="z-50">
          <Menu.Popup
            style={style}
            className={cn(
              className,
              theme.raised,
              "min-w-52 rounded-lg border border-input bg-card py-1 shadow-lg outline-hidden transition duration-150 ease-out-quart data-ending-style:opacity-0 data-starting-style:-translate-y-1 data-starting-style:opacity-0 motion-reduce:transition-none",
            )}
          >
            {rescheduleDays(today).map(({ day, label }) => (
              <Menu.Item key={day} className={ITEM} onClick={() => onPick(day)}>
                {label}
                <span className="annotation text-muted-foreground">{shortWeekday(day)} {dayOfMonth(day)}</span>
              </Menu.Item>
            ))}
            {onOther && (
              <>
                <Menu.Separator className="my-1 h-px bg-border" />
                <Menu.Item className={ITEM} onClick={onOther}>Pick a date…</Menu.Item>
                <Menu.Item className={ITEM} onClick={() => onPick(null)}>No date</Menu.Item>
              </>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
