import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

/**
 * The way back to the gallery, first in the header of every page inside a
 * prototype. It keeps its word on a phone too, under the arrow: an arrow alone
 * doesn't say where it goes.
 */
export function GalleryLink() {
  return (
    <Link
      href="/"
      className="flex min-h-11 min-w-11 shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[0.6875rem] leading-none font-medium transition-colors hover:bg-muted active:bg-muted sm:flex-row sm:gap-2 sm:px-2.5 sm:text-sm"
    >
      <ArrowLeftIcon className="size-4 shrink-0" aria-hidden />
      <span>
        Gallery<span className="sr-only">, all experiments</span>
      </span>
    </Link>
  );
}

/** Between the steps of the path, from sm: up. */
export function PathSeparator() {
  return (
    <span aria-hidden className="hidden text-muted-foreground sm:inline">
      /
    </span>
  );
}
