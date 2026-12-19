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
 * Light / Dark / System. Dark is the default (see ThemeProvider).
 * The chosen option is only known on the client, so nothing is marked
 * selected until after hydration.
 */
export function ThemeSelector() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const current = mounted ? theme : undefined;

  return (
    <div
      role="group"
      aria-label="Theme"
      className="flex items-center rounded-lg border p-0.5"
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const selected = current === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={selected}
            aria-label={label}
            title={label}
            onClick={() => setTheme(value)}
            className={cn(
              "flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              selected
                ? "bg-muted text-foreground"
                : "hover:text-foreground active:bg-muted",
            )}
          >
            <Icon className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
