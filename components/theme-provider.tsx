"use client";

import { useSyncExternalStore, type ComponentProps } from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";

const noop = () => () => {};

export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <BrowserBar />
      {children}
    </NextThemesProvider>
  );
}

/**
 * The browser's own bar matches ink or paper, by the theme chosen here: a
 * `prefers-color-scheme` rule would only know the device's. Hex: not every
 * browser reads oklch here. On the server, and so while hydrating, it is dark,
 * the default: any other first value would leave the server's tag beside it.
 */
function BrowserBar() {
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return <meta name="theme-color" content={mounted && resolvedTheme === "light" ? "#f9f6f1" : "#100e0c"} />;
}
