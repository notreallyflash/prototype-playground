/* eslint-disable @next/next/no-img-element -- thumbnails are pre-sized WebP files
   with a cache-busting query; the image optimizer adds nothing here. */
import { useId } from "react";
import Link from "next/link";
import { EntryNumber } from "@/components/brand/entry-number";
import type { GalleryPrototype } from "@/lib/prototypes";
import { fullDate, relativeDate } from "./dates";

export function PrototypeCard({ prototype, now }: { prototype: GalleryPrototype; now: number }) {
  const { slug, title, description, tags, updatedAt, thumbnails, hidden, entry } = prototype;
  const id = useId();

  // Named by its title, described by the rest ("Entry 1", tags, date,
  // description), so a screen reader hears "Motion Tuner, link" first.
  return (
    <Link
      href={`/prototypes/${slug}`}
      aria-labelledby={`${id}-title`}
      aria-describedby={[entry !== null && `${id}-entry`, `${id}-meta`, description && `${id}-desc`].filter(Boolean).join(" ")}
      className="group -m-2 flex flex-col gap-3 rounded-2xl p-2 transition-colors duration-200 ease-out-quart hover:bg-muted/55 active:bg-muted/55"
    >
      <div
        className="relative aspect-[16/10] overflow-hidden rounded-xl border bg-muted transition-colors duration-200 ease-out-quart group-hover:border-[color-mix(in_oklch,var(--signal)_55%,var(--border))] group-active:border-[color-mix(in_oklch,var(--signal)_55%,var(--border))]"
      >
        {thumbnails ? (
          <>
            {/* Light/dark switch is pure CSS, so there's no flash on load. */}
            <img
              src={thumbnails.light}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover dark:hidden"
            />
            <img
              src={thumbnails.dark}
              alt=""
              loading="lazy"
              decoding="async"
              className="hidden size-full object-cover dark:block"
            />
          </>
        ) : (
          <div className="flex size-full items-center justify-center bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-[size:14px_14px]">
            <span className="annotation text-muted-foreground">No preview yet</span>
          </div>
        )}
        {entry !== null && (
          <EntryNumber
            id={`${id}-entry`}
            entry={entry}
            className="annotation absolute top-2.5 left-2.5 rounded-md bg-background/80 px-1.5 py-0.5 text-[0.7rem] text-foreground backdrop-blur-sm"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1 px-1">
        <div id={`${id}-meta`} className="annotation flex justify-between gap-3 text-muted-foreground">
          <span className="truncate">
            {tags.map((t) => `#${t}`).join(" ")}
            {hidden && (tags.length > 0 ? " · hidden" : "hidden")}
          </span>
          <time dateTime={updatedAt} title={`Updated ${fullDate(updatedAt)}`} className="shrink-0">
            {relativeDate(updatedAt, now)}
          </time>
        </div>
        <h2 id={`${id}-title`} className="truncate font-display text-xl font-[650]">{title}</h2>
        {description && (
          <p id={`${id}-desc`} className="line-clamp-2 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
    </Link>
  );
}
