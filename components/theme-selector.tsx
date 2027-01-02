"use client";

import { useSyncExternalStore, type ComponentType } from "react";
import { Menu } from "@base-ui/react/menu";
import { CheckIcon, ChevronDownIcon, MoonIcon, SunIcon, SunMoonIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

// "Match device" has no monitor icon: that read as a desktop layout. Its stored
// value stays next-themes' "system", so choices saved before still work.
const OPTIONS: { value: string; label: string; Icon: ComponentType<{ className?: string }> }[] = [
  { value: "light", label: "Light", Icon: SunIcon },
  { value: "dark", label: "Dark", Icon: MoonIcon },
  { value: "system", label: "Match device", Icon: SunMoonIcon },
];

const noop = () => () => {};

/**
 * One button that shows the choice in use, and a menu that names all three.
 * Dark is the default (see ThemeProvider). The choice is only known on the
 * client, so until hydration the button is empty, at the size of Dark and Light. It ends
 * at Sign out, so a longer choice only grows into the empty bar.
 */
export function ThemeSelector() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const current = mounted ? OPTIONS.find((o) => o.value === theme) : undefined;

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        render={<Button variant="ghost" className="h-11 min-w-11 gap-2 px-3 sm:min-w-27 sm:justify-start" />}
        aria-label={current ? `Theme: ${current.label}` : "Theme"}
      >
        {current && (
          <>
            <current.Icon aria-hidden />
            <span className="hidden sm:inline">{current.label}</span>
            <ChevronDownIcon aria-hidden className="hidden text-muted-foreground sm:block" />
          </>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} collisionPadding={8} className="z-50">
          <Menu.Popup className="min-w-48 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg outline-hidden transition-opacity duration-150 ease-out-quart data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none">
            <Menu.RadioGroup aria-label="Theme" value={current?.value} onValueChange={(value) => setTheme(value)}>
              {OPTIONS.map(({ value, label, Icon }) => (
                <Menu.RadioItem
                  key={value}
                  value={value}
                  closeOnClick
                  className="flex min-h-11 cursor-default items-center gap-3 rounded-lg px-3 text-sm -outline-offset-2 select-none data-checked:font-medium data-highlighted:bg-muted"
                >
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {label}
                  <Menu.RadioItemIndicator className="ml-auto pl-4">
                    <CheckIcon aria-hidden className="size-4" />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
