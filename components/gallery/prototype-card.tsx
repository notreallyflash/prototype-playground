import { useId } from "react";
import Link, { useLinkStatus } from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { EntryNumber } from "@/components/brand/entry-number";
import { Cover } from "@/components/covers/cover";
import { StageMark } from "@/components/lifecycle/stage-mark";
import { CARD, COVER_MOTION } from "./card-styles";
import type { GalleryPrototype } from "@/lib/prototypes";
import { cn } from "@/lib/utils";
import { fullDate, relativeDate } from "./dates.mjs";

type PrototypeCardProps = {
  prototype: GalleryPrototype;
  now: number;
  /** Takes the whole row from md: up, cover beside text, so an odd number of cards leaves no gap. */
  wide?: boolean;
};

export function PrototypeCard({ prototype, now, wide = false }: PrototypeCardProps) {
  const { slug, title, description, tags, updatedAt, hidden, entry, stage } = prototype;
  const id = useId();

  // Named by its title, described by the rest ("Entry 1", date, description,
  // tags), so a screen reader hears "Motion Tuner, link" first.
  return (
    <Link
      href={`/prototypes/${slug}`}
      aria-labelledby={`${id}-title`}
      aria-describedby={[entry !== null && `${id}-entry`, stage && `${id}-stage`, `${id}-date`, description && `${id}-desc`, (tags.length > 0 || hidden) && `${id}-tags`].filter(Boolean).join(" ")}
      className={cn(CARD, wide && "md:flex-row")}
    >
      {/* The cover is artwork about the prototype (C-37), not a picture of its screen. */}
      <div className={cn("relative aspect-[16/10] shrink-0 overflow-hidden border-b", wide && "md:w-3/5 md:border-r md:border-b-0")}>
        <Cover id={slug} className={COVER_MOTION} />
      </div>
      <div className={cn("flex min-w-0 flex-1 flex-col gap-2.5 p-5 sm:p-6", wide && "lg:p-8")}>
        {/* Which prototype, and how far along: the same five steps a project's card shows. */}
        <div className="annotation flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-muted-foreground">
          {entry !== null && <EntryNumber id={`${id}-entry`} entry={entry} />}
          {stage && (
            <span id={`${id}-stage`} className="ml-auto">
              <StageMark stage={stage} />
            </span>
          )}
        </div>
        <h3 id={`${id}-title`} className={cn("font-display text-2xl leading-tight font-[650] text-balance", wide && "lg:text-4xl")}>
          {title}
        </h3>
        {description && (
          <p id={`${id}-desc`} className="line-clamp-5 text-[0.95rem] leading-relaxed text-pretty text-muted-foreground">
            {description}
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-4 pt-3">
          <span className="annotation flex min-w-0 flex-col gap-1 text-muted-foreground">
            <time id={`${id}-date`} dateTime={updatedAt} title={fullDate(updatedAt)}>
              Updated {relativeDate(updatedAt, now)}
            </time>
            <span id={`${id}-tags`} className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
              {tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
              {hidden && <span className="text-foreground">hidden</span>}
            </span>
          </span>
          <OpenMark />
        </div>
      </div>
    </Link>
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
