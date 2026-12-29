"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CategoryView, DataSetId } from "./types.mjs";
import { api, type ApiError, type ProductDetail, type ProductList } from "./api-client";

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
  const shown = useRef<ProductList | null>(null);
  // The newest data set seen, by the list or an open product.
  const dataSet = useRef<DataSetId | null>(null);

  const apply = useCallback((ticket: number, result: Awaited<ReturnType<typeof api.list>>) => {
    if (ticket !== latest.current) return;
    if (result.ok) {
      shown.current = result.data;
      dataSet.current = result.data.dataSetId;
    }
    setState((s) => (result.ok ? { data: result.data, loading: false, error: null } : { data: s.data, loading: false, error: result.error }));
  }, []);

  useEffect(() => {
    const ticket = ++latest.current;
    void api.list().then((result) => apply(ticket, result));
  }, [apply]);

  const reload = useCallback(async () => {
    const ticket = ++latest.current;
    setState((s) => ({ ...s, loading: true }));
    const result = await api.list();
    apply(ticket, result);
    return result.ok;
  }, [apply]);

  /** Loads again if a product just read is newer than the list's, so the two never disagree. */
  const catchUp = useCallback(
    ({ product, dataSetId }: ProductDetail) => {
      dataSet.current = dataSetId;
      const list = shown.current;
      if (!list) return;
      if (list.dataSetId !== dataSetId || list.products.find((p) => p.id === product.id)?.version !== product.version) void reload();
    },
    [reload],
  );

  /** A category as the server just answered, until the next list has it. */
  const showCategory = useCallback((saved: CategoryView) => {
    setState((s) => {
      if (!s.data) return s;
      const { id, name, version, productCount } = saved;
      const categories = s.data.categories.map((c) => (c.id === id && c.version < version ? { id, name, version, productCount } : c));
      return { ...s, data: { ...s.data, categories } };
    });
  }, []);

  /** Whether a change made for this data set still counts, as far as this page knows. */
  const isCurrent = useCallback((dataSetId: DataSetId) => dataSet.current === dataSetId, []);

  return { ...state, reload, catchUp, showCategory, isCurrent };
}
