import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LogOutIcon } from "lucide-react";
import { Wordmark } from "@/components/brand/mark";
import { ThemeSelector } from "@/components/theme-selector";
import { Button } from "@/components/ui/button";
import { gateEnabled } from "@/lib/access/core.mjs";

/**
 * The bar every signed-in page shares: something on the left, then theme and
 * Sign out. `contained` lines it up with the gallery's column; prototype
 * pages use the full width, and there it stays at the top while the page
 * scrolls, so the way back to the gallery is always in reach. There it is as
 * low as 44px controls and their focus outlines allow: the height is the
 * prototype's. Its line is a shadow: it lies over the border some prototypes
 * draw below it.
 */
export function HeaderBar({ children, contained = false }: { children: ReactNode; contained?: boolean }) {
  return (
    <header
      data-thumbnail-hide
      data-trail-header={contained ? undefined : ""}
      className={cn(
        "flex w-full shrink-0 items-center justify-between gap-2",
        contained
          ? "mx-auto h-16 max-w-6xl px-2 sm:px-4"
          : "sticky top-0 z-30 h-13 bg-background px-1 shadow-[0_1px_0_var(--border)] sm:px-4",
      )}
    >
      {children}
      <div className="flex shrink-0 items-center gap-1">
        <ThemeSelector words={!contained} />
        {/* Production only: there is nothing to sign out of in `next dev`. */}
        {gateEnabled() && (
          <form method="post" action="/api/auth/logout">
            <Button type="submit" variant="ghost" className="h-11 min-w-11 gap-2 px-3">
              <LogOutIcon aria-hidden />
              <span className="sr-only sm:not-sr-only">Sign out</span>
            </Button>
          </form>
        )}
      </div>
    </header>
  );
}

/** The gallery's header: the wordmark. Prototype pages use PrototypeHeader. */
export function SiteHeader() {
  return (
    <HeaderBar contained>
      <Link href="/" className="flex min-h-11 items-center rounded-lg px-2">
        <Wordmark />
      </Link>
    </HeaderBar>
  );
}
