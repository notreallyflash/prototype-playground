import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LogOutIcon } from "lucide-react";
import { Wordmark } from "@/components/brand/mark";
import { SignOutForm } from "@/components/sign-out-form";
import { ThemeSelector } from "@/components/theme-selector";
import { Button } from "@/components/ui/button";
import { gateEnabled } from "@/lib/access/core.mjs";

/**
 * The bar every signed-in page shares: something on the left, then theme and
 * Sign out. `contained` lines it up with the gallery's column; prototype
 * pages use the full width.
 */
export function HeaderBar({ children, contained = false }: { children: ReactNode; contained?: boolean }) {
  return (
    <header
      data-thumbnail-hide
      className={cn(
        "flex h-16 w-full shrink-0 items-center justify-between gap-2",
        contained ? "mx-auto max-w-5xl px-2 sm:px-4" : "px-2 sm:px-4",
      )}
    >
      {children}
      <div className="flex shrink-0 items-center gap-1">
        <ThemeSelector />
        {/* Production only: there is nothing to sign out of in `next dev`. */}
        {gateEnabled() && (
          <SignOutForm>
            <Button type="submit" variant="ghost" className="h-11 min-w-11 gap-2 px-3">
              <LogOutIcon aria-hidden />
              <span className="sr-only sm:not-sr-only">Sign out</span>
            </Button>
          </SignOutForm>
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
