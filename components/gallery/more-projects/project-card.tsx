import Link from "next/link";
import { ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import { Cover } from "@/components/covers/cover";
import { cn } from "@/lib/utils";
import { CARD, COVER_MOTION } from "../card-styles";
import { STAGE_STRIP, type Project } from "./projects";

/**
 * A project that is described here, not run: its cover, what it is and where
 * it stands. The whole card leads to its details page (C-36) through the one
 * link in it; a public address, if there is one, leaves Trail. It never says
 * "Open": that word belongs to prototypes.
 */
export function ProjectCard({ project }: { project: Project }) {
  const { slug, name, description, category, status, link } = project;
  const stage = STAGE_STRIP.indexOf(status as (typeof STAGE_STRIP)[number]);

  return (
    <article className={cn(CARD, "relative")}>
      <div className="relative aspect-[16/10] shrink-0 overflow-hidden border-b">
        <Cover id={slug} className={COVER_MOTION} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-5 sm:p-6">
        <div className="annotation flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-muted-foreground">
          <span>{category}</span>
          <span className="flex shrink-0 items-center gap-2 text-foreground">
            {/* Five stages, this far along. The words beside it say which. */}
            <span aria-hidden className="flex gap-1">
              {STAGE_STRIP.map((name, index) => (
                <span key={name} className={cn("h-1.5 w-3 rounded-full", index <= stage ? "bg-foreground" : "bg-border")} />
              ))}
            </span>
            <span>
              <span className="sr-only">Status: </span>
              {status}
            </span>
          </span>
        </div>
        <h3 className="font-display text-2xl leading-tight font-[650] text-balance">{name}</h3>
        <p className="text-[0.95rem] leading-relaxed text-pretty text-muted-foreground">{description}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 pt-1">
          {/* The link covers the whole card; its focus outline stays on its own words. */}
          <Link
            href={`/projects/${slug}`}
            className="flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium after:absolute after:inset-0 after:rounded-2xl"
          >
            <span>
              View project details<span className="sr-only">: {name}</span>
            </span>
            <ArrowRightIcon aria-hidden className="size-4 shrink-0 transition-transform duration-200 ease-out-quart group-hover:translate-x-1 group-active:translate-x-1 motion-reduce:transition-none" />
          </Link>
          {link && (
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="relative z-10 flex min-h-11 items-center gap-1.5 rounded-lg text-sm text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground active:text-foreground active:decoration-foreground"
            >
              {link.label}
              <ArrowUpRightIcon aria-hidden className="size-4 shrink-0" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
