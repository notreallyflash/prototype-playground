"use client";

import { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import { parseQuery, queryToParams } from "./query.mjs";
import type { Query } from "./types.mjs";

/** Keeps the product sheet's parameter, and replaces everything else. */
function writeUrl(query: Query) {
  const params = queryToParams(query);
  const product = new URLSearchParams(window.location.search).get("product");
  if (product) params.set("product", product);
  const search = params.toString();
  window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname);
}

/**
 * The list's filters and sort. Local state is the source of truth (so a
 * change can run inside a view transition); the URL mirrors it, so filters
 * survive a reload and can be shared.
 */
export function useListQuery() {
  const searchParams = useSearchParams();
  const [query, setQueryState] = useState<Query>(() => parseQuery(searchParams));
  const setQuery = useCallback((next: Query) => {
    setQueryState(next);
    writeUrl(next);
  }, []);
  return [query, setQuery] as const;
}

/** The product whose sheet is open, from the URL (`?product=p_012`). */
export function useOpenProduct() {
  const searchParams = useSearchParams();
  const open = searchParams.get("product");
  const openProduct = useCallback((id: string) => {
    const params = new URLSearchParams(window.location.search);
    params.set("product", id);
    // Opening from the list adds a history entry, so Back closes the sheet.
    window.history.pushState({ stockroomSheet: true }, "", `?${params}`);
  }, []);
  const closeProduct = useCallback(() => {
    if (window.history.state?.stockroomSheet) {
      window.history.back();
      return;
    }
    // Opened from a link: close in place rather than leaving the page.
    const params = new URLSearchParams(window.location.search);
    params.delete("product");
    const search = params.toString();
    window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname);
  }, []);
  return { open, openProduct, closeProduct };
}
