"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, type ApiError, type ProductList } from "./api-client";

export type StockState = {
  data: ProductList | null;
  loading: boolean;
  /** The last load's error. Earlier data stays visible when a refresh fails. */
  error: ApiError | null;
};

/** Loads the list once, and again on demand (after every change). */
export function useStock() {
  const [state, setState] = useState<StockState>({ data: null, loading: true, error: null });
  const latest = useRef(0);

  const apply = useCallback((ticket: number, result: Awaited<ReturnType<typeof api.list>>) => {
    if (ticket !== latest.current) return;
    setState((s) => (result.ok ? { data: result.data, loading: false, error: null } : { data: s.data, loading: false, error: result.error }));
  }, []);

  useEffect(() => {
    const ticket = ++latest.current;
    void api.list().then((result) => apply(ticket, result));
  }, [apply]);

  const reload = useCallback(async () => {
    const ticket = ++latest.current;
    setState((s) => ({ ...s, loading: true }));
    apply(ticket, await api.list());
  }, [apply]);

  return { ...state, reload };
}
