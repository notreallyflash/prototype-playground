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
  document.startViewTransition(() => flushSync(update));
}

export function Gallery({ prototypes }: { prototypes: GalleryPrototype[] }) {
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

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search prototypes"
            placeholder="Search"
            value={input}
            onChange={(e) => {
              const value = e.target.value;
              setInput(value);
              withViewTransition(() => setQuery(value));
            }}
            className="h-11 pl-9 text-base sm:text-sm"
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
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((p) => (
            <li
              key={p.slug}
              style={{ viewTransitionName: `card-${p.slug}` }}
            >
              <PrototypeCard prototype={p} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-16 text-center text-sm text-muted-foreground">
          {prototypes.length === 0 ? "No prototypes yet." : "No matches."}
        </p>
      )}
    </div>
  );
}
