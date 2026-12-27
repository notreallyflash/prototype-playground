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

/**
 * Whether an answer may move focus: only if it is still in the form that asked,
 * or nowhere. If the user has gone on to something else, it stays there.
 */
export function mayMoveFocus(form: HTMLElement | null) {
  const at = document.activeElement;
  return !at || at === document.body || at.getAttribute("role") === "dialog" || !!form?.contains(at);
}

/**
 * For a button that fills in, confirms or lets go of something and is about to
 * go itself: to the open form's heading, or the sheet's title, where a second
 * Enter does nothing. Never to a field of a form that may hold something to
 * send. Call it before the button goes, or the dialog takes focus.
 */
export function focusHeading() {
  const find = (selector: string) => document.querySelector<HTMLElement>(`[role=dialog] ${selector}`);
  (find("[data-form-heading]") ?? find("[data-sheet-title]"))?.focus();
}

/** For a message's ref: on a phone it can appear below the sheet's edge, unseen. */
export function reveal(element: HTMLElement | null) {
  element?.scrollIntoView({ block: "nearest" });
}

/** For a notice's id: moves focus to it, so a second Enter doesn't press one of its buttons unread. */
export function focusNotice(id: string) {
  document.getElementById(id)?.focus();
}

/** Something that needs a decision, with its buttons. With an id, it can take focus itself. */
export function Notice({ message, role, id, children }: { message: ReactNode; role?: "alert" | "note"; id?: string; children?: ReactNode }) {
  return (
    <div ref={role === "alert" ? reveal : undefined} role={role} id={id} tabIndex={id ? -1 : undefined} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border px-4 py-3">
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
