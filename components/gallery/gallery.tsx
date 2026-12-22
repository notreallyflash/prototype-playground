"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { GalleryPrototype } from "@/lib/prototypes";
import { collectTags, filterPrototypes } from "./filter";
import { PrototypeCard } from "./prototype-card";
import { TagFilter } from "./tag-filter";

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

/**
 * `now` comes from the server, so relative dates match on hydration.
 */
export function Gallery({ prototypes, now }: { prototypes: GalleryPrototype[]; now: number }) {
  // The input updates immediately; the filter query updates inside the
  // transition, so fast typing never loses characters.
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);

  const hasHidden = prototypes.some((p) => p.hidden);
  const visibleSource = showHidden
    ? prototypes
    : prototypes.filter((p) => !p.hidden);
  const tags = collectTags(visibleSource);
  const results = filterPrototypes(prototypes, { query, tag, showHidden });

  const filtered = Boolean(query.trim() || tag);
  const count = `${results.length} ${results.length === 1 ? "entry" : "entries"}`;
  const clear = () => {
    setInput("");
    withViewTransition(() => {
      setQuery("");
      setTag(null);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="mt-6 mb-1 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
        <h1 className="font-display text-[clamp(2rem,6vw,3.25rem)] leading-none font-[650]">
          Experiments
        </h1>
        <p className="annotation text-muted-foreground" aria-live="polite">
          {count} · recently updated first
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search prototypes"
            placeholder="Search experiments"
            value={input}
            onChange={(e) => {
              const value = e.target.value;
              setInput(value);
              withViewTransition(() => setQuery(value));
            }}
            className="h-11 rounded-xl pl-9 text-base sm:text-sm"
          />
        </div>
        {hasHidden && (
          <div className="flex min-h-11 items-center gap-2">
            <Switch
              id="show-hidden"
              checked={showHidden}
              onCheckedChange={(checked) =>
                withViewTransition(() => setShowHidden(checked))
              }
            />
            <Label htmlFor="show-hidden" className="text-muted-foreground">
              Show hidden
            </Label>
          </div>
        )}
      </div>

      {tags.length > 0 && (
        <TagFilter
          tags={tags}
          selected={tag}
          onSelect={(next) => withViewTransition(() => setTag(next))}
        />
      )}

      {results.length > 0 ? (
        <ul className="grid grid-cols-1 gap-x-5 gap-y-7 pt-2 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((p) => (
            <li
              key={p.slug}
              style={{ viewTransitionName: `card-${p.slug}` }}
            >
              <PrototypeCard prototype={p} now={now} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-14 text-center">
          <p className="annotation text-muted-foreground">
            {prototypes.length === 0 ? "No prototypes yet." : "No matches."}
          </p>
          {filtered && (
            <button
              type="button"
              onClick={clear}
              className="min-h-11 rounded-lg px-3 text-sm font-medium text-foreground underline-offset-4 hover:underline active:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
