"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type Toast = { id: number; message: string };
const ToastContext = createContext<(message: string) => void>(() => {});

/** Shows a short confirmation. Announced politely; replaces any earlier one. */
export function useToast() {
  return useContext(ToastContext);
}

/**
 * A small toast in a polite live region (plan §7), instead of an npm
 * dependency. The region is always in the page, so screen readers announce
 * what is put into it.
 *
 * It never takes a press. It shows at the bottom, clear of the page header.
 * Below lg: an open sheet has its buttons there, so then it shows at the top,
 * over the page behind and clear of the sheet's Close button. From lg: up it is
 * at the left, clear of the side panel.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const next = useRef(0);
  const show = useCallback((message: string) => setToast({ id: ++next.current, message }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed bottom-0 left-0 z-[60] flex max-w-[calc(100vw-4rem)] px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:px-4 lg:pb-4 max-lg:in-[body:has([role=dialog][data-open])]:top-[max(0.5rem,env(safe-area-inset-top))] max-lg:in-[body:has([role=dialog][data-open])]:bottom-auto max-lg:in-[body:has([role=dialog][data-open])]:pb-0"
      >
        {toast && (
          <p
            key={toast.id}
            data-toast
            className="max-w-md rounded-xl border bg-popover px-4 py-2.5 text-sm text-popover-foreground shadow-lg [overflow-wrap:anywhere] transition-[opacity,translate] duration-200 ease-out-quart starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none"
          >
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}
