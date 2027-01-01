import type { ReactNode } from "react";
import Link from "next/link";
import { EntryNumber } from "@/components/brand/entry-number";
import { GalleryLink, PathSeparator } from "@/components/gallery-link";
import { HeaderBar } from "@/components/site-header";
import { parseMarkdown } from "@/lib/markdown.mjs";
import type { GalleryPrototype } from "@/lib/prototypes";
import { cn } from "@/lib/utils";
import { MarkdownView } from "./markdown-view";

/** The two documents every prototype has, and where each is read. */
const KINDS = {
  how: { label: "How it works", path: "how-it-works", empty: "This prototype has no written description yet." },
  record: { label: "Record", path: "record", empty: "This prototype has no record yet." },
} as const;
export type DocKind = keyof typeof KINDS;

/**
 * A prototype's document as a page: what the prototype is, then its
 * HOW_IT_WORKS.md (/how-it-works/<slug>) or its RECORD.md (/record/<slug>).
 * The document's own title line is left out; the page already has one. The
 * two pages link to each other under the title. `lead` is shown above the
 * document (the record's stage).
 */
export function DocPage({ prototype, source, kind = "how", lead }: { prototype: GalleryPrototype; source: string | null; kind?: DocKind; lead?: ReactNode }) {
  const { slug, title, description, tags, entry } = prototype;
  const blocks = source === null ? [] : parseMarkdown(source);
  const body = blocks[0]?.type === "heading" && blocks[0].level === 1 ? blocks.slice(1) : blocks;
  const { label, empty } = KINDS[kind];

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
          <span className="hidden shrink-0 text-sm text-muted-foreground sm:inline">{label}</span>
        </nav>
      </HeaderBar>
      <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-20 sm:pt-10">
        <p className="annotation flex flex-wrap gap-x-3 text-muted-foreground">
          {entry !== null && <EntryNumber entry={entry} className="text-foreground" />}
          <span>{label}</span>
          {tags.length > 0 && <span>{tags.map((tag) => `#${tag}`).join(" ")}</span>}
        </p>
        <h1 className="mt-2 font-display text-3xl font-[650] text-balance">{title}</h1>
        {description && <p className="mt-3 text-pretty text-muted-foreground">{description}</p>}
        {/* The prototype's two documents. The one being read is marked, not linked away from. */}
        <nav aria-label={`About ${title}`} className="mt-5 flex gap-2">
          {(Object.keys(KINDS) as DocKind[]).map((other) => (
            <Link
              key={other}
              href={`/${KINDS[other].path}/${slug}`}
              aria-current={other === kind ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-xl border px-4 text-sm font-medium transition-colors motion-reduce:transition-none",
                other === kind ? "border-signal shadow-[inset_0_0_0_1px_var(--signal)]" : "text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted active:text-foreground",
              )}
            >
              {KINDS[other].label}
            </Link>
          ))}
        </nav>
        {lead}
        {body.length > 0 ? <MarkdownView blocks={body} /> : <p className="mt-10 border-t pt-6 text-sm text-muted-foreground">{empty}</p>}
      </main>
    </div>
  );
}
