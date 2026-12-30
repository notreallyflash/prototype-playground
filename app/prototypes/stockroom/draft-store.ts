"use client";

import { useCallback, useSyncExternalStore } from "react";
import { forgetIfSignedOut, onForgotten } from "@/lib/unsaved";
import { toStored } from "./drafts.mjs";

// Unsaved input, held outside the forms and mirrored to sessionStorage: it
// survives a closed sheet, a reload and an expired session, in this tab only.
// Signing out clears it, in every tab, and nothing here is read without checking
// that first (lib/unsaved.ts).
// Where storage is refused it still lives in memory.
// v2: costs are typed in dinars. One left from when they were pounds must not come back as dinars.
const PREFIX = "trail:stockroom:draft:v2:";
const drafts = new Map<string, object | null>();
const listeners = new Set<() => void>();
let changes = 0;

type Read<T> = (raw: unknown) => T | null;

/** Between forgetting and the forms being drawn empty: what they hold is still the old input. */
let emptying = false;
// May happen while rendering, which must not update other components: tell them after.
onForgotten(() => {
  drafts.clear();
  emptying = true;
  queueMicrotask(() => {
    emptying = false;
    announce();
  });
});

function announce() {
  changes++;
  for (const listener of listeners) listener();
}

export function peekDraft<T extends object>(key: string, read: Read<T>): T | null {
  forgetIfSignedOut();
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
  forgetIfSignedOut();
  // A key pressed in a form still showing the old input would bring it all back.
  if (draft && emptying) return;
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
  forgetIfSignedOut();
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
  listeners.add(listener);
  return () => void listeners.delete(listener);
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
