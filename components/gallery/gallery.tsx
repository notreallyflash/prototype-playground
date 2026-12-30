"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { GalleryPrototype } from "@/lib/prototypes";
import { collectTags, filterPrototypes, type GalleryFilter } from "./filter";
import { groupPrototypes } from "./groups";
import { PROJECTS } from "./more-projects/projects";
import { PrototypeCard } from "./prototype-card";
import { TagFilter } from "./tag-filter";
import { useGalleryFilter } from "./use-gallery-filter";

/**
 * Applies a filter change inside a view transition, so cards fade and slide
 * to their new positions instead of popping. Falls back to an instant update
 * where unsupported or when the user prefers reduced motion.
 */
function withViewTransition(update: () => void) {
  if (
    typeof document.startViewTransition !== "function" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    update();
    return;
  }
  // A newer transition (the next keystroke) or a hidden tab skips this one,
  // which rejects `ready`. The update itself still runs; other errors surface.
  document
    .startViewTransition(() => flushSync(update))
    .ready.catch((error: unknown) => {
      if (!(error instanceof DOMException && (error.name === "AbortError" || error.name === "InvalidStateError"))) throw error;
    });
}

/** The first section's first cards are in view on most screens. */
const EAGER = 2;

/**
 * `now` comes from the server, so relative dates match on hydration.
 */
export function Gallery({ prototypes, now }: { prototypes: GalleryPrototype[]; now: number }) {
  const [filter, setFilter] = useGalleryFilter();
  // The input updates immediately; the filter updates inside the transition,
  // so fast typing never loses characters.
  const [input, setInput] = useState(filter.query);
  const searchRef = useRef<HTMLInputElement>(null);

  const { showHidden } = filter;
  const listed = showHidden ? prototypes : prototypes.filter((p) => !p.hidden);
  const tags = collectTags(listed);
  // A tag only hidden entries have goes with them; an old address may name one that is gone.
  const tag = filter.tag !== null && tags.includes(filter.tag) ? filter.tag : null;
  const query = filter.query;
  const results = filterPrototypes(prototypes, { query, tag, showHidden });
  // More projects aren't searched, as nothing there runs here. But someone looking for one by name is told where it is.
  const elsewhere = results.length === 0 && query.trim() ? PROJECTS.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase())) : [];
  const change = (next: Partial<GalleryFilter>) => withViewTransition(() => setFilter({ query: input, tag, showHidden, ...next }));

  const filtered = Boolean(query.trim() || tag);
  const total = `${listed.length} ${listed.length === 1 ? "prototype" : "prototypes"}`;
  const clear = () => {
    setInput("");
    change({ query: "", tag: null });
    // The button goes away, so focus moves to where filtering starts.
    searchRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchRef}
              type="search"
              aria-label="Search prototypes"
              placeholder="Search prototypes"
              value={input}
              onChange={(e) => {
                const value = e.target.value;
                setInput(value);
                change({ query: value });
              }}
              className="h-11 rounded-xl pl-10 text-base sm:text-sm"
            />
          </div>
          {prototypes.some((p) => p.hidden) && (
            <div className="flex min-h-11 items-center gap-2">
              <Switch id="show-hidden" checked={showHidden} onCheckedChange={(checked) => change({ showHidden: checked })} />
              <Label htmlFor="show-hidden" className="flex min-h-11 items-center text-muted-foreground">
                Show hidden
              </Label>
            </div>
          )}
          <p data-entry-count className="annotation ml-auto shrink-0 text-right text-muted-foreground" aria-live="polite">
            {filtered ? `${results.length} of ${total}` : total}
          </p>
        </div>
        {tags.length > 0 && <TagFilter tags={tags} selected={tag} onSelect={(next) => change({ tag: next })} />}
      </div>

      {results.length > 0 ? (
        <div className="flex flex-col gap-12">
          {groupPrototypes(results).map((group, groupIndex) => (
            <section key={group.id} aria-labelledby={group.id} className="flex flex-col gap-4">
              <div className="flex flex-col gap-x-4 gap-y-1.5 sm:flex-row sm:items-baseline">
                <h2 id={group.id} className="shrink-0 font-display text-2xl leading-none font-[650]">
                  {group.title}
                </h2>
                <p className="text-sm text-pretty text-muted-foreground">{group.description}</p>
              </div>
              <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:gap-6">
                {group.prototypes.map((p, index) => {
                  const wide = index === 0 && group.prototypes.length % 2 === 1;
                  return (
                    <li key={p.slug} style={{ viewTransitionName: `card-${p.slug}` }} className={wide ? "md:col-span-2" : undefined}>
                      <PrototypeCard prototype={p} now={now} wide={wide} eager={groupIndex === 0 && index < EAGER} />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed px-4 py-14 text-center">
          <p className="text-pretty text-muted-foreground">
            {prototypes.length === 0 ? "No prototypes yet." : "No prototypes match your search."}
            {elsewhere.length > 0 && (
              <span className="mt-1 block text-foreground">
                {elsewhere.map((p) => p.name).join(", ")} {elsewhere.length === 1 ? "is a separate project" : "are separate projects"}, listed below under More projects.
              </span>
            )}
          </p>
          {filtered && (
            <Button variant="outline" className="h-11 px-4" onClick={clear}>
              Show all prototypes
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
