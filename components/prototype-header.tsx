import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, InfoIcon } from "lucide-react";
import { EntryNumber } from "@/components/brand/entry-number";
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
      <div className="flex min-w-0 items-center gap-1 sm:gap-2">
        <Link
          href="/"
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:text-foreground active:text-foreground"
        >
          <ArrowLeftIcon className="size-4 shrink-0" aria-hidden />
          <span className="sr-only sm:not-sr-only">Experiments</span>
        </Link>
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
      </div>
    </HeaderBar>
  );
}
