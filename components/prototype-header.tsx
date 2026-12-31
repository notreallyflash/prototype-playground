import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardCheckIcon, InfoIcon } from "lucide-react";
import { EntryNumber } from "@/components/brand/entry-number";
import { GalleryLink, PathSeparator } from "@/components/gallery-link";
import { hasPlan } from "@/components/review/plans";
import { HeaderBar } from "@/components/site-header";
import { getPrototype } from "@/lib/prototypes";

/**
 * The slim header on a private prototype page: back to the gallery, the
 * entry number, and the title, which links to how the prototype works. It reads them itself, signed in only
 * (getPrototype checks access). Public pages (/p/<slug>) never render it, so
 * they show neither the gallery navigation nor the number.
 */
export async function PrototypeHeader({ slug }: { slug: string }) {
  const prototype = await getPrototype(slug);
  if (!prototype) notFound();

  return (
    <HeaderBar>
      <nav aria-label="Trail" className="flex min-w-0 items-center sm:gap-2">
        <GalleryLink />
        <PathSeparator />
        {prototype.entry !== null && (
          // From sm: up; on a phone the title needs the room, and the
          // number is on the gallery card.
          <EntryNumber entry={prototype.entry} className="annotation hidden shrink-0 text-foreground sm:inline" />
        )}
        {/* The title opens the prototype's HOW_IT_WORKS.md, in the app. On a
            phone there is no room for the icon beside a whole title, so a
            dotted underline marks the link there. */}
        <Link
          href={`/how-it-works/${slug}`}
          className="group flex min-h-11 min-w-11 items-center gap-2 rounded-lg sm:px-1"
        >
          <span className="truncate font-display text-base font-[650] underline decoration-muted-foreground decoration-dotted underline-offset-4 sm:no-underline">
            {prototype.title}
          </span>
          <InfoIcon className="hidden size-4 shrink-0 sm:block text-muted-foreground transition-colors group-hover:text-foreground group-active:text-foreground" aria-hidden />
          <span className="sr-only shrink-0 text-sm text-muted-foreground transition-colors group-hover:text-foreground group-active:text-foreground md:not-sr-only">
            How it works
          </span>
        </Link>
        {/* Review Mode (C-38), for prototypes with a test plan. Icon alone until there is room for the word. */}
        {hasPlan(slug) && (
          <Link
            href={`/review/${slug}`}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors hover:bg-muted active:bg-muted lg:px-2.5"
          >
            <ClipboardCheckIcon className="size-4 shrink-0" aria-hidden />
            <span className="sr-only lg:not-sr-only">
              Review<span className="sr-only"> {prototype.title}</span>
            </span>
          </Link>
        )}
      </nav>
    </HeaderBar>
  );
}
