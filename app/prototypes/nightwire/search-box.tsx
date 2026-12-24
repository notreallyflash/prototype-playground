"use client";

import type { Ref } from "react";
import { KitField } from "@/components/nightwire/kit-field";
import { cn } from "@/lib/utils";

type SearchBoxProps = { ref: Ref<HTMLInputElement>; open: boolean; query: string; onChange: (query: string) => void; onClose: () => void };

/** The search field, opened under the title. Escape closes it. */
export function SearchBox({ ref, open, query, onChange, onClose }: SearchBoxProps) {
  return (
    <div
      id="nightwire-search"
      inert={!open}
      role="search"
      className={cn(
        "grid transition-[grid-template-rows,margin] duration-200 ease-out motion-reduce:transition-none",
        // Closed, it takes back the column's gap as well.
        open ? "grid-rows-[1fr]" : "-mt-3 grid-rows-[0fr] sm:-mt-6",
      )}
    >
      <div className="-mx-1 min-h-0 overflow-hidden px-1">
        <div className="flex py-1">
          <KitField
            ref={ref}
            type="search"
            value={query}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              // The browser's own Escape only empties the field.
              event.preventDefault();
              onClose();
            }}
            aria-label="Search tasks"
            placeholder="Search titles, notes and projects"
            autoComplete="off"
            enterKeyHint="search"
          />
        </div>
      </div>
    </div>
  );
}
