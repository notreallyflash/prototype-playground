"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { GalleryFilter } from "./filter";

function toSearch({ query, tag, showHidden }: GalleryFilter) {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query);
  if (tag) params.set("tag", tag);
  if (showHidden) params.set("hidden", "1");
  return params.toString();
}

/**
 * The gallery's filters. Local state is the source of truth, so a change can
 * run inside a view transition. The address mirrors it, so coming back from a
 * prototype, or reloading, shows the same list.
 */
export function useGalleryFilter() {
  const params = useSearchParams();
  const [filter, setState] = useState<GalleryFilter>(() => ({
    query: params.get("q") ?? "",
    tag: params.get("tag"),
    showHidden: params.get("hidden") === "1",
  }));
  const setFilter = (next: GalleryFilter) => {
    setState(next);
    const search = toSearch(next);
    try {
      window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname);
    } catch {
      // Safari refuses after 100 changes in 30 seconds. The list itself is right.
    }
  };
  return [filter, setFilter] as const;
}
