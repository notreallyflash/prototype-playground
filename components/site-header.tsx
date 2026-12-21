import Link from "next/link";
import { ArrowLeftIcon, LogOutIcon } from "lucide-react";
import { ThemeSelector } from "@/components/theme-selector";
import { Button } from "@/components/ui/button";
import { gateEnabled } from "@/lib/access/core.mjs";

type SiteHeaderProps = {
  /** Page title shown next to the back link on prototype pages. */
  title?: string;
};

export function SiteHeader({ title }: SiteHeaderProps) {
  return (
    <header
      data-thumbnail-hide
      className="flex h-16 shrink-0 items-center justify-between gap-2 px-2 sm:px-4"
    >
      {title ? (
        <Link
          href="/"
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeftIcon className="size-4 shrink-0" />
          <span className="truncate text-foreground">{title}</span>
        </Link>
      ) : (
        <Link
          href="/"
          className="flex min-h-11 items-center rounded-lg px-2 font-medium tracking-tight"
        >
          Trail
        </Link>
      )}
      <div className="flex items-center gap-1">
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
