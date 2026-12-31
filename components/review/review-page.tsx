import Link from "next/link";
import { ArrowUpRightIcon } from "lucide-react";
import { EntryNumber } from "@/components/brand/entry-number";
import { GalleryLink, PathSeparator } from "@/components/gallery-link";
import { HeaderBar } from "@/components/site-header";
import { readBuildId } from "@/lib/build-id";
import type { GalleryPrototype } from "@/lib/prototypes";
import { region } from "@/lib/region.mjs";
import { PLANS } from "./plans";
import { ReviewMode } from "./review-mode";

const DAY = { day: "numeric", month: "short", year: "numeric" } as const;
/** Read here, not in the component: a render must not read the clock itself. */
const requestDay = () => region.formatInstant(Date.now(), DAY);

/**
 * The page at /review/<slug>: which prototype and which build is under
 * review, the ways back, that everything stays in this browser, and then the
 * review itself. Trail's chrome, not the prototype's look.
 */
export function ReviewPage({ prototype }: { prototype: GalleryPrototype }) {
  const { slug, title, description, entry, updatedAt } = prototype;
  const build = readBuildId();

  return (
    <div className="flex min-h-dvh flex-col">
      <HeaderBar>
        <nav aria-label="Trail" className="flex min-w-0 items-center sm:gap-2">
          <GalleryLink />
          <PathSeparator />
          <Link
            href={`/prototypes/${slug}`}
            className="flex min-h-11 min-w-11 items-center rounded-lg font-display text-base font-[650] underline decoration-muted-foreground decoration-dotted underline-offset-4 hover:decoration-foreground active:decoration-foreground sm:px-1"
          >
            <span className="truncate">
              <span className="sr-only">Back to </span>
              {title}
            </span>
          </Link>
          <PathSeparator />
          <span className="hidden shrink-0 text-sm text-muted-foreground sm:inline">Review</span>
        </nav>
      </HeaderBar>
      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-20 sm:px-6 sm:pt-10">
        <p className="annotation flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
          {entry !== null && <EntryNumber entry={entry} className="text-foreground" />}
          <span>Review mode</span>
        </p>
        <h1 className="mt-2 font-display text-3xl font-[650] text-balance sm:text-4xl">Review {title}</h1>
        {description && <p className="mt-3 text-pretty text-muted-foreground">{description}</p>}
        <dl className="annotation mt-4 flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
          <div className="flex gap-2">
            <dt>Build</dt>
            <dd data-build className="text-foreground">
              {build}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt>Prototype updated</dt>
            <dd className="text-foreground">{region.formatInstant(updatedAt, DAY)}</dd>
          </div>
        </dl>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <a
            href={`/prototypes/${slug}`}
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border bg-card px-4 text-sm font-medium transition-colors hover:border-foreground hover:bg-muted active:border-foreground active:bg-muted"
          >
            Open {title} in a new tab
            <ArrowUpRightIcon aria-hidden className="size-4 shrink-0" />
          </a>
        </div>
        <p data-local-note className="mt-5 rounded-xl border border-dashed p-3 text-sm leading-relaxed text-pretty text-muted-foreground sm:p-4">
          <span className="font-medium text-foreground">Kept in this browser only.</span> Reviews are not sent to Trail&apos;s server or anywhere else, and nothing is recorded while you use the
          prototype. <span className="font-medium text-foreground">They stay here after you sign out,</span> so anyone who signs in to Trail on this browser afterwards can read them. Delete a review from its list when you are done with it, or clear the browser&apos;s data.
        </p>
        <ReviewMode slug={slug} prototype={title} plan={PLANS[slug]} build={build} today={requestDay()} />
      </main>
    </div>
  );
}
