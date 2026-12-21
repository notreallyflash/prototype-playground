import Link from "next/link";
import type { ReactNode } from "react";
import { LogOutIcon } from "lucide-react";
import { Wordmark } from "@/components/brand/mark";
import { ThemeSelector } from "@/components/theme-selector";
import { Button } from "@/components/ui/button";
import { gateEnabled } from "@/lib/access/core.mjs";

/** The bar every signed-in page shares: something on the left, then theme and Sign out. */
export function HeaderBar({ children }: { children: ReactNode }) {
  return (
    <header
      data-thumbnail-hide
      className="flex h-16 shrink-0 items-center justify-between gap-2 px-2 sm:px-4"
    >
      {children}
      <div className="flex shrink-0 items-center gap-1">
        <ThemeSelector />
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
    <HeaderBar>
      <Link href="/" className="flex min-h-11 items-center rounded-lg px-2">
        <Wordmark />
      </Link>
    </HeaderBar>
  );
}
