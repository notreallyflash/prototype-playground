import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { EntryNumber } from "@/components/brand/entry-number";
import { HeaderBar } from "@/components/site-header";
import { parseMarkdown } from "@/lib/markdown.mjs";
import type { GalleryPrototype } from "@/lib/prototypes";
import { MarkdownView } from "./markdown-view";

/**
 * The page at /how-it-works/<slug>: what the prototype is, then its
 * HOW_IT_WORKS.md. The document's own title line is left out; the page
 * already has one.
 */
export function DocPage({ prototype, source }: { prototype: GalleryPrototype; source: string | null }) {
  const { slug, title, description, tags, entry } = prototype;
  const blocks = source === null ? [] : parseMarkdown(source);
  const body = blocks[0]?.type === "heading" && blocks[0].level === 1 ? blocks.slice(1) : blocks;

  return (
    <div className="flex min-h-dvh flex-col">
      <HeaderBar>
        <Link
          href={`/prototypes/${slug}`}
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:text-foreground active:text-foreground"
        >
          <ArrowLeftIcon className="size-4 shrink-0" aria-hidden />
          <span className="truncate">
            <span className="sr-only">Back to </span>
            {title}
          </span>
        </Link>
      </HeaderBar>
      <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-20 sm:pt-10">
        <p className="annotation flex flex-wrap gap-x-3 text-muted-foreground">
          {entry !== null && <EntryNumber entry={entry} className="text-foreground" />}
          <span>How it works</span>
          {tags.length > 0 && <span>{tags.map((tag) => `#${tag}`).join(" ")}</span>}
        </p>
        <h1 className="mt-2 font-display text-3xl font-[650] text-balance">{title}</h1>
        {description && <p className="mt-3 text-pretty text-muted-foreground">{description}</p>}
        {body.length > 0 ? (
          <MarkdownView blocks={body} />
        ) : (
          <p className="mt-10 border-t pt-6 text-sm text-muted-foreground">This prototype has no written description yet.</p>
        )}
      </main>
    </div>
  );
}
