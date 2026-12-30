"use client";

import { Tooltip } from "@base-ui/react/tooltip";
import type { ReactNode } from "react";
import theme from "@/components/nightwire/theme.module.css";
import { themed, useLook } from "@/components/nightwire/use-look";
import { cn } from "@/lib/utils";

/** The page's themed area, in the look saved by Nightwire Tuner (or the shipped one). */
export function Shell({ children }: { children: ReactNode }) {
  const [look] = useLook();
  const { className, style } = themed(look);
  return (
    <main className={cn(className, theme.ground, "flex-1 bg-background")} style={style}>
      <Tooltip.Provider delay={500}>
        <div className="mx-auto w-full max-w-2xl px-4 pt-3 pb-24 sm:pt-8 lg:max-w-[88rem] lg:px-8">{children}</div>
      </Tooltip.Provider>
    </main>
  );
}
