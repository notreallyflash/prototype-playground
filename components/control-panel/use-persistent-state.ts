"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

// localStorage-backed state, namespaced under "trail:<key>".
// - Never read during server render: the server snapshot is always `null`,
//   so the first paint uses defaults and stored values load on mount.
// - All storage access is wrapped in try/catch; if storage is unavailable
//   (private mode, quota) values live in memory for the session, and
//   useIsSaved says so.

const PREFIX = "trail:";
const memory = new Map<string, string>();
/** Keys whose last write was refused: storage may still have an older value. */
const unsaved = new Set<string>();
const listeners = new Map<string, Set<() => void>>();

function read(key: string): string | null {
  if (unsaved.has(key)) return memory.get(key) ?? null;
  try {
    const value = window.localStorage.getItem(key);
    if (value !== null) return value;
  } catch {
    // fall through to memory
  }
  return memory.get(key) ?? null;
}

function write(key: string, value: string | null) {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    unsaved.delete(key);
  } catch {
    // The memory copy stands in, so the older stored value can't replace it.
    unsaved.add(key);
  }
  listeners.get(key)?.forEach((notify) => notify());
}

function subscribe(key: string, notify: () => void) {
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(notify);
  const onStorage = (e: StorageEvent) => {
    if (e.key === key) notify();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    set.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * @param key       Namespaced per prototype, e.g. "motion-tuner:settings".
 * @param defaults  Used on the server, on first visit and after reset.
 * @param sanitize  Turns whatever is stored (possibly stale or corrupt) into a
 *                  valid value; return `defaults` when it can't.
 */
export function usePersistentState<T>(
  key: string,
  defaults: T,
  sanitize: (stored: unknown) => T,
): [T, (next: T) => void, () => void] {
  const storageKey = PREFIX + key;

  const raw = useSyncExternalStore(
    useCallback((notify) => subscribe(storageKey, notify), [storageKey]),
    () => read(storageKey),
    () => null,
  );

  const value = useMemo(() => {
    if (raw === null) return defaults;
    try {
      return sanitize(JSON.parse(raw));
    } catch {
      return defaults;
    }
    // `defaults` and `sanitize` are expected to be module-level constants.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);

  const setValue = useCallback(
    (next: T) => write(storageKey, JSON.stringify(next)),
    [storageKey],
  );
  const reset = useCallback(() => write(storageKey, null), [storageKey]);

  return [value, setValue, reset];
}

/** False while the last write to `key` was refused and lives only in this tab. */
export function useIsSaved(key: string): boolean {
  const storageKey = PREFIX + key;
  return useSyncExternalStore(
    useCallback((notify) => subscribe(storageKey, notify), [storageKey]),
    () => !unsaved.has(storageKey),
    () => true,
  );
}
