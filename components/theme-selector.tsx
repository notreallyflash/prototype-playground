"use client";

import { useSyncExternalStore, type ComponentType } from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

const OPTIONS: { value: string; label: string; Icon: ComponentType<{ className?: string }> }[] = [
  { value: "light", label: "Light", Icon: SunIcon },
  { value: "dark", label: "Dark", Icon: MoonIcon },
  { value: "system", label: "System", Icon: MonitorIcon },
];

const noop = () => () => {};

/**
 * Light / Dark / System. Dark is the default (see ThemeProvider). System
 * follows the device; it is not a desktop view, so on prototype pages
 * (`words`) each icon has its word: under it, or beside it from lg: up.
 * The chosen option is only known on the client, so nothing is marked
 * selected until after hydration.
 */
export function ThemeSelector({ words = false }: { words?: boolean }) {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const current = mounted ? theme : undefined;

  return (
    <div
      role="group"
      aria-label="Theme"
      className={cn("flex items-center", !words && "rounded-xl border p-0.5")}
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const selected = current === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={selected}
            aria-label={label}
            title={value === "system" ? "System: follows this device" : label}
            onClick={() => setTheme(value)}
            className={cn(
              "flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-200 ease-out-quart",
              words && "flex-col gap-1 text-[0.6875rem] leading-none font-medium lg:w-auto lg:flex-row lg:gap-2 lg:px-3 lg:text-sm",
              selected
                ? "bg-muted text-foreground"
                : "hover:bg-muted/60 hover:text-foreground active:bg-muted/60 active:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {words && label}
          </button>
        );
      })}
    </div>
  );
}
