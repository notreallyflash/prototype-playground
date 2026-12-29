"use client";

import { Tooltip } from "@base-ui/react/tooltip";
import type { ReactElement, ReactNode } from "react";
import { cn } from "@/lib/utils";
import theme from "./theme.module.css";
import { themed, useLook } from "./use-look";

type TipProps = {
  label: ReactNode;
  /** The control it explains. It keeps its own accessible name: touch and screen readers get no tooltip. */
  children: ReactElement;
  side?: "top" | "bottom";
};

/** Says what a control does, on hover and on keyboard focus. */
export function Tip({ label, children, side = "top" }: TipProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner side={side} sideOffset={6} collisionPadding={12} className="z-50">
          <TipPopup>{label}</TipPopup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** It opens outside the page's tree, so it carries the theme itself. Read only while one is open. */
function TipPopup({ children }: { children: ReactNode }) {
  const [look] = useLook();
  const { className, style } = themed(look);
  return (
    <Tooltip.Popup
      style={style}
      className={cn(
        className,
        theme.raised,
        "max-w-72 rounded-md border border-input bg-card px-3 py-2 text-sm shadow-lg transition duration-150 ease-out-quart data-ending-style:opacity-0 data-instant:transition-none data-starting-style:opacity-0 motion-reduce:transition-none",
      )}
    >
      {children}
    </Tooltip.Popup>
  );
}
