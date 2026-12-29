import Link from "next/link";
import { EntryNumber } from "@/components/brand/entry-number";
import { GalleryLink, PathSeparator } from "@/components/gallery-link";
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
        <nav aria-label="Trail" className="flex min-w-0 items-center sm:gap-2">
          <GalleryLink />
          <PathSeparator />
          <Link
            href={`/prototypes/${slug}`}
            className="flex min-h-11 min-w-11 items-center rounded-lg font-display sm:px-1 text-base font-[650] underline decoration-muted-foreground decoration-dotted underline-offset-4 hover:decoration-foreground active:decoration-foreground"
          >
            <span className="truncate">
              <span className="sr-only">Back to </span>
              {title}
            </span>
          </Link>
          <PathSeparator />
          <span className="hidden shrink-0 text-sm text-muted-foreground sm:inline">How it works</span>
        </nav>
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
