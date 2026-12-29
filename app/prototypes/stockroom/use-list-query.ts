"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

/** Only what changes, or how to work it out from the filters as they are then. */
export type Change = Partial<Query> | ((now: Query) => Partial<Query>);

/**
 * The list's filters and sort. Local state is the source of truth (so a
 * change can run inside a view transition); the URL mirrors it, so filters
 * survive a reload and can be shared. A change is worked out when it is made
 * and not when it was asked for: one pressed just before may still be waiting
 * for its transition.
 */
export function useListQuery() {
  const searchParams = useSearchParams();
  const [query, setQueryState] = useState<Query>(() => parseQuery(searchParams));
  const latest = useRef(query);
  const setQuery = useCallback((change: Change) => {
    const next = { ...latest.current, ...(typeof change === "function" ? change(latest.current) : change) };
    latest.current = next;
    setQueryState(next);
    writeUrl(next);
  }, []);
  return [query, setQuery] as const;
}

/** The product whose sheet is open, from the URL (`?product=p_012`). */
export function useOpenProduct() {
  const searchParams = useSearchParams();
  const open = searchParams.get("product");
  // Going back takes a moment: asked twice, it would leave Stockroom.
  const goingBack = useRef(false);
  useEffect(() => {
    const arrived = () => {
      goingBack.current = false;
    };
    window.addEventListener("popstate", arrived);
    return () => window.removeEventListener("popstate", arrived);
  }, []);
  const openProduct = useCallback((id: string) => {
    const params = new URLSearchParams(window.location.search);
    // Asked twice, it would take two Closes.
    if (params.get("product") === id && !goingBack.current) return;
    params.set("product", id);
    goingBack.current = false;
    // Opening from the list adds a history entry, so Back closes the sheet.
    window.history.pushState({ stockroomSheet: true }, "", `?${params}`);
  }, []);
  const closeProduct = useCallback(() => {
    if (goingBack.current) return;
    if (window.history.state?.stockroomSheet) {
      goingBack.current = true;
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
