"use client";

import { useCallback, useSyncExternalStore } from "react";
import { forgetIfSignedOut, SIGNED_OUT } from "@/lib/unsaved";
import { toStored } from "./drafts.mjs";

// Unsaved input, held outside the forms and mirrored to sessionStorage: it
// survives a closed sheet, a reload and an expired session, in this tab only.
// Signing out clears it, in every tab (lib/unsaved.ts).
// Where storage is refused it still lives in memory.
const PREFIX = "trail:stockroom:draft:";
const drafts = new Map<string, object | null>();
const listeners = new Set<() => void>();
let changes = 0;

type Read<T> = (raw: unknown) => T | null;

// pageshow: Back can bring a page from before the sign-out to life again.
const SIGN_OUT_EVENTS = [SIGNED_OUT, "storage", "pageshow"];
let checked = false;
/** Forgets everything if someone has signed out in another tab, or here. */
function checkSignOut(event: Event) {
  checked = true;
  if (!forgetIfSignedOut() && event.type !== SIGNED_OUT) return;
  drafts.clear();
  announce();
}

function announce() {
  changes++;
  for (const listener of listeners) listener();
}

export function peekDraft<T extends object>(key: string, read: Read<T>): T | null {
  if (!checked) {
    checked = true;
    forgetIfSignedOut();
  }
  if (!drafts.has(key)) {
    let stored: T | null = null;
    try {
      stored = read(JSON.parse(window.sessionStorage.getItem(PREFIX + key) ?? "null"));
    } catch {
      // Storage refused, or not JSON: no draft.
    }
    drafts.set(key, stored);
  }
  return drafts.get(key) as T | null;
}

export function writeDraft(key: string, draft: object | null) {
  drafts.set(key, draft);
  try {
    if (draft) window.sessionStorage.setItem(PREFIX + key, JSON.stringify(toStored(draft)));
    else window.sessionStorage.removeItem(PREFIX + key);
  } catch {
    // Kept in memory.
  }
  announce();
}

/** Changes a draft that is still there. One that was dropped stays dropped. */
export function updateDraft<T extends object>(key: string, read: Read<T>, change: (draft: T) => object | null) {
  const draft = peekDraft(key, read);
  if (draft) writeDraft(key, change(draft));
}

/** Every key with a draft, from memory and from before a reload. */
export function draftKeys(): string[] {
  const keys = new Set([...drafts].filter(([, draft]) => draft).map(([key]) => key));
  try {
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(PREFIX)) keys.add(key.slice(PREFIX.length));
    }
  } catch {
    // Memory only.
  }
  return [...keys];
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    for (const type of SIGN_OUT_EVENTS) window.addEventListener(type, checkSignOut);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    for (const type of SIGN_OUT_EVENTS) window.removeEventListener(type, checkSignOut);
  };
}

/** One draft, or null. `read` must be a stable function that cleans what was stored. */
export function useDraft<T extends object>(key: string | null, read: Read<T>): T | null {
  const snapshot = useCallback(() => (key ? peekDraft(key, read) : null), [key, read]);
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

/** Re-renders whenever any draft changes. */
export function useDraftChanges() {
  return useSyncExternalStore(subscribe, () => changes, () => 0);
}
