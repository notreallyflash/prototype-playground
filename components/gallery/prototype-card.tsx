/* eslint-disable @next/next/no-img-element -- thumbnails are pre-sized WebP files
   with a cache-busting query; the image optimizer adds nothing here. */
import { useId } from "react";
import Link, { useLinkStatus } from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { EntryNumber } from "@/components/brand/entry-number";
import type { GalleryPrototype } from "@/lib/prototypes";
import { cn } from "@/lib/utils";
import { fullDate, relativeDate } from "./dates";

type PrototypeCardProps = {
  prototype: GalleryPrototype;
  now: number;
  /** Takes the whole row from md: up, image beside text, so an odd number of cards leaves no gap. */
  wide?: boolean;
  /** Near the top of the page: load the image at once. */
  eager?: boolean;
};

export function PrototypeCard({ prototype, now, wide = false, eager = false }: PrototypeCardProps) {
  const { slug, title, description, tags, updatedAt, thumbnails, hidden, entry } = prototype;
  const id = useId();

  // Named by its title, described by the rest ("Entry 1", date, description,
  // tags), so a screen reader hears "Motion Tuner, link" first.
  return (
    <Link
      href={`/prototypes/${slug}`}
      aria-labelledby={`${id}-title`}
      aria-describedby={[entry !== null && `${id}-entry`, `${id}-date`, description && `${id}-desc`, (tags.length > 0 || hidden) && `${id}-tags`].filter(Boolean).join(" ")}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-colors duration-200 ease-out-quart",
        "hover:border-[color-mix(in_oklch,var(--signal)_55%,var(--border))] hover:bg-muted active:border-signal active:bg-muted",
        wide && "md:flex-row",
      )}
    >
      <div className={cn("relative aspect-[16/10] shrink-0 overflow-hidden border-b bg-muted", wide && "md:w-3/5 md:border-r md:border-b-0")}>
        {thumbnails ? <Thumbnail {...thumbnails} eager={eager} /> : <NoPreview />}
      </div>
      <div className={cn("flex min-w-0 flex-1 flex-col gap-2 p-4 sm:p-5", wide && "md:justify-center lg:p-8")}>
        <div className="annotation flex items-baseline justify-between gap-3 text-muted-foreground">
          {entry !== null && <EntryNumber id={`${id}-entry`} entry={entry} />}
          <time id={`${id}-date`} dateTime={updatedAt} title={`Updated ${fullDate(updatedAt)}`} className="ml-auto shrink-0">
            {relativeDate(updatedAt, now)}
          </time>
        </div>
        <h3 id={`${id}-title`} className={cn("font-display text-2xl leading-tight font-[650] text-balance", wide && "lg:text-3xl")}>
          {title}
        </h3>
        {description && (
          <p id={`${id}-desc`} className="line-clamp-4 text-[0.95rem] leading-relaxed text-pretty text-muted-foreground">
            {description}
          </p>
        )}
        <div className={cn("flex items-end justify-between gap-4 pt-2", !wide && "mt-auto")}>
          <span id={`${id}-tags`} className="annotation flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
            {tags.map((tag) => (
              <span key={tag}>#{tag}</span>
            ))}
            {hidden && <span className="text-foreground">hidden</span>}
          </span>
          <OpenMark />
        </div>
      </div>
    </Link>
  );
}

/**
 * Both themes are in the page, one on top of the other, and CSS shows one: no
 * flash on load, and none on a theme change, as the other is already there.
 */
function Thumbnail({ light, dark, eager }: { light: string; dark: string; eager: boolean }) {
  const image = "absolute inset-0 size-full object-cover object-top";
  const loading = eager ? "eager" : "lazy";
  return (
    <>
      <img src={light} alt="" loading={loading} decoding="async" className={cn(image, "dark:opacity-0")} />
      <img src={dark} alt="" loading={loading} decoding="async" className={cn(image, "opacity-0 dark:opacity-100")} />
    </>
  );
}

function NoPreview() {
  return (
    <div className="flex size-full items-center justify-center bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-[size:14px_14px]">
      <span className="annotation bg-muted px-2 text-muted-foreground">No preview yet</span>
    </div>
  );
}

/** What pressing the card does, and that it is doing it while the page loads. */
function OpenMark() {
  const { pending } = useLinkStatus();
  return (
    <span aria-hidden className="flex shrink-0 items-center gap-1.5 text-sm font-medium">
      {pending ? "Opening…" : "Open"}
      <ArrowRightIcon
        className={cn(
          "size-4 transition-transform duration-200 ease-out-quart group-hover:translate-x-1 group-focus-visible:translate-x-1 group-active:translate-x-1 motion-reduce:transition-none",
          pending && "translate-x-1",
        )}
      />
    </span>
  );
}
