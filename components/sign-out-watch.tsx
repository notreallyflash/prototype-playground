"use client";

import { useEffect } from "react";
import { forgetIfSignedOut, setLeaving } from "@/lib/unsaved";

/**
 * On every page: forgets this tab's unsaved input as soon as someone has signed
 * out, here or in another tab. The sign-in page a sign-out leads to has it too.
 */
export function SignOutWatch() {
  useEffect(() => {
    forgetIfSignedOut();
    const submitted = (event: SubmitEvent) => {
      if (event.target instanceof HTMLFormElement && new URL(event.target.action).pathname === "/api/auth/logout") setLeaving(true);
    };
    // Back can show this same page again, as it was left.
    const shown = (event: PageTransitionEvent) => {
      if (event.persisted) setLeaving(false);
      forgetIfSignedOut();
    };
    // storage: another tab noticed. The rest: this one is used again.
    const types = ["storage", "focus"];
    for (const type of types) window.addEventListener(type, forgetIfSignedOut);
    window.addEventListener("pageshow", shown);
    document.addEventListener("submit", submitted);
    document.addEventListener("visibilitychange", forgetIfSignedOut);
    return () => {
      for (const type of types) window.removeEventListener(type, forgetIfSignedOut);
      window.removeEventListener("pageshow", shown);
      document.removeEventListener("submit", submitted);
      document.removeEventListener("visibilitychange", forgetIfSignedOut);
    };
  }, []);
  return null;
}
