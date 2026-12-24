"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, type ApiError, type ProductDetail } from "./api-client";
import type { DataSetId, ProductView } from "./types.mjs";

type Loaded = {
  id: string;
  data: ProductDetail | null;
  /** The last load's error. Earlier data stays, so a failed refresh hides nothing. */
  error: ApiError | null;
};

/**
 * The open product. Answers can arrive in any order and after the sheet has
 * moved on, so each load takes a ticket and only the newest one for the
 * product that is open now is kept. After a reset the same id can be another
 * product, so what is shown is also told apart by its data set and version.
 */
export function useProduct(productId: string | null, onLoaded: (detail: ProductDetail) => void) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [asked, setAsked] = useState(productId);
  const open = useRef<string | null>(null);
  const latest = useRef(0);

  // Opening a product starts afresh, even the one shown last: what was loaded
  // then may be out of date. Closing keeps it while the sheet slides away.
  if (productId !== asked) {
    setAsked(productId);
    if (productId !== null) setLoaded(null);
  }

  const receive = useCallback(
    (id: string, ticket: number, result: Awaited<ReturnType<typeof api.product>>) => {
      if (ticket !== latest.current || open.current !== id) return;
      setLoaded((l) => {
        // Read before a change that is already shown; the load after it is on its way.
        if (result.ok && l?.data?.dataSetId === result.data.dataSetId && l.data.product.version > result.data.product.version) return l;
        if (result.ok) return { id, data: result.data, error: null };
        const kept = l?.id === id && result.error.status !== 404 ? l.data : null;
        return { id, data: kept, error: result.error };
      });
      if (result.ok) onLoaded(result.data);
    },
    [onLoaded],
  );

  useEffect(() => {
    open.current = productId;
    if (!productId) return;
    const ticket = ++latest.current;
    void api.product(productId).then((result) => receive(productId, ticket, result));
  }, [productId, receive]);

  /** Loads a product again, if it is still the open one. Null if it couldn't, or isn't. */
  const reload = useCallback(
    async (id: string): Promise<ProductView | null> => {
      if (open.current !== id) return null;
      const ticket = ++latest.current;
      const result = await api.product(id);
      receive(id, ticket, result);
      return result.ok && open.current === id ? result.data.product : null;
    },
    [receive],
  );

  /**
   * Shows a change's result at once, if it is of the product shown: the same id
   * in the data set the change was made for, and not older than what is shown.
   */
  const show = useCallback((product: ProductView, dataSetId: DataSetId) => {
    setLoaded((l) => (l?.data && l.id === product.id && l.data.dataSetId === dataSetId && product.version >= l.data.product.version ? { ...l, data: { ...l.data, product } } : l));
  }, []);

  return { loaded, reload, show };
}
