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
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {toast && (
          <p
            key={toast.id}
            data-toast
            className="pointer-events-auto max-w-md rounded-xl border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg transition-[opacity,translate] duration-200 ease-out-quart starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none"
          >
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}
