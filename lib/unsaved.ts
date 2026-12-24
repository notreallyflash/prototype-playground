// Unsaved input that prototypes keep in a tab (sessionStorage keys named
// trail:<slug>:draft:…). Everyone signs in with the same password, so signing
// out must not leave one person's input for the next. A session that merely
// expires keeps it.
//
// sessionStorage belongs to one tab, and other tabs may be open or asleep, so
// signing out also leaves a mark in localStorage. A tab whose own mark differs
// forgets its input before using it.
const MARK = "trail:signed-out";
/** Sent to this page's window when Sign out is pressed here; other tabs get a storage event. */
export const SIGNED_OUT = "trail:signed-out";
const DRAFT = /^trail:[a-z0-9-]+:draft:/;

function removeDrafts() {
  const keys = Array.from({ length: window.sessionStorage.length }, (_, i) => window.sessionStorage.key(i));
  for (const key of keys) if (key && DRAFT.test(key)) window.sessionStorage.removeItem(key);
}

/** When someone presses Sign out. */
export function forgetUnsavedInput() {
  try {
    removeDrafts();
    window.localStorage.setItem(MARK, new Date().toISOString());
  } catch {
    // Storage refused: nothing was kept there either.
  }
  window.dispatchEvent(new Event(SIGNED_OUT));
}

/** Forgets this tab's input if someone has signed out since it last looked. True if so. */
export function forgetIfSignedOut(): boolean {
  try {
    const mark = window.localStorage.getItem(MARK) ?? "";
    if (mark === (window.sessionStorage.getItem(MARK) ?? "")) return false;
    removeDrafts();
    window.sessionStorage.setItem(MARK, mark);
    return true;
  } catch {
    return false;
  }
}
