// Unsaved input that prototypes keep in a tab (sessionStorage keys named
// trail:<slug>:draft:…), and signing out. Everyone signs in with the same
// password, so signing out must not leave one person's input for the next. A
// session that merely expires keeps it.
//
// The server says when: every sign-out sets a cookie with a new random id
// (lib/access/auth-routes.ts). Each tab remembers the last id it saw and forgets
// its input when the cookie differs. So it doesn't matter which tab signed out,
// what page this one is on, or whether scripts had loaded. Two things look:
// - components/sign-out-watch.tsx, on every page, so input goes promptly;
// - whoever is about to read input (forgetIfSignedOut), so it can never be used
//   first, even if nothing else has run.

/** Readable by scripts on purpose: it says only that someone signed out. */
export const SIGN_OUT_COOKIE = "trail_signed_out";
const MARK = "trail:signed-out";
const DRAFT = /^trail:[a-z0-9-]+:draft:/;
const listeners = new Set<() => void>();
/** The last id seen by this page ("" for none yet), or null before it has looked. */
let seen: string | null = null;
/** This page has pressed Sign out and is on its way to the sign-in page. */
let leaving = false;
/** It forgot its input while leaving, so what it holds since then must go too if it is shown again. */
let forgotLeaving = false;

/**
 * What is typed between pressing Sign out and leaving goes too: this page then
 * doesn't note that it has forgotten, so the next one to load does it again.
 * Pressing Sign out by itself forgets nothing: it can fail, and only a new id in
 * the cookie says that it didn't.
 */
export function setLeaving(value: boolean) {
  leaving = value;
  if (!value && forgotLeaving) seen = "";
  forgotLeaving = false;
}

/**
 * Whether this page has pressed Sign out and may be replaced at any moment. What
 * is only shown now may never be read: news that matters must also be kept
 * with the input, which a sign-out that works forgets and one that fails brings back.
 */
export const isLeaving = () => leaving;

/** Calls back when input is forgotten, for copies held in memory. */
export function onForgotten(listener: () => void) {
  listeners.add(listener);
}

/** Forgets this tab's input if anyone has signed out since it last looked. */
export function forgetIfSignedOut() {
  if (typeof document === "undefined") return;
  const id = document.cookie.match(/(?:^|; )trail_signed_out=([^;]*)/)?.[1] ?? "";
  const first = seen === null;
  if (id === "" || id === seen) {
    seen ??= "";
    return;
  }
  // A page's own copies are as old as its last look, whatever the tab has noted since.
  let stale = !first;
  try {
    if (id !== window.sessionStorage.getItem(MARK)) {
      stale = true;
      const keys = Array.from({ length: window.sessionStorage.length }, (_, i) => window.sessionStorage.key(i));
      for (const key of keys) if (key && DRAFT.test(key)) window.sessionStorage.removeItem(key);
      if (!leaving) window.sessionStorage.setItem(MARK, id);
    }
  } catch {
    // Storage refused: there are only copies in memory.
    stale = true;
  }
  seen = id;
  if (!stale) return;
  forgotLeaving = leaving;
  for (const listener of listeners) listener();
  try {
    // Tells the other tabs to look now: they get a storage event.
    window.localStorage.setItem(MARK, id);
  } catch {
    // They look when next used.
  }
}
