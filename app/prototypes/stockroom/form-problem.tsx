"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Signing in returns here, filters and open product included. */
export function SignInLink({ className }: { className?: string }) {
  const here = typeof window === "undefined" ? "/prototypes/stockroom" : window.location.pathname + window.location.search;
  return (
    <Link href={`/login?next=${encodeURIComponent(here)}`} className={className ?? "font-medium underline underline-offset-4"}>
      Sign in
    </Link>
  );
}

/** Focus for when the pressed button goes away: the product's record form, once it is drawn. */
export function focusRecordForm() {
  requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-record-amount]")?.focus());
}

/** For a message's ref: on a phone it can appear below the sheet's edge, unseen. */
export function reveal(element: HTMLElement | null) {
  element?.scrollIntoView({ block: "nearest" });
}

/** Something that needs a decision, with its buttons. */
export function Notice({ message, role, children }: { message: ReactNode; role?: "alert" | "note"; children?: ReactNode }) {
  return (
    <div ref={role === "alert" ? reveal : undefined} role={role} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border px-4 py-3">
      <p className="min-w-0 flex-1 basis-48 text-sm [overflow-wrap:anywhere]">{message}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function NoticeButton({ onClick, children, quiet = false }: { onClick: () => void; children: ReactNode; quiet?: boolean }) {
  return (
    <Button type="button" variant={quiet ? "ghost" : "outline"} className="h-11 rounded-xl" onClick={onClick}>
      {children}
    </Button>
  );
}
