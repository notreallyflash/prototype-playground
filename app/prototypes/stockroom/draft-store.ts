"use client";

import { useCallback, useSyncExternalStore } from "react";
import { toStored } from "./drafts.mjs";

// Unsaved input, held outside the forms and mirrored to sessionStorage: it
// survives a closed sheet, a reload and signing in again, in this tab only.
// Where storage is refused it still lives in memory.
const PREFIX = "trail:stockroom:draft:";
const drafts = new Map<string, object | null>();
const listeners = new Set<() => void>();
let changes = 0;

type Read<T> = (raw: unknown) => T | null;

export function peekDraft<T extends object>(key: string, read: Read<T>): T | null {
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
  changes++;
  for (const listener of listeners) listener();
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
