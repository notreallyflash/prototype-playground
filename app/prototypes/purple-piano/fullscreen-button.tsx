"use client";

import { useSyncExternalStore, type RefObject } from "react";
import { MaximizeIcon, MinimizeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

function subscribe(notify: () => void) {
  document.addEventListener("fullscreenchange", notify);
  return () => document.removeEventListener("fullscreenchange", notify);
}

/** Hidden where the browser has no element fullscreen (iPhone). */
export function FullscreenButton({ target }: { target: RefObject<HTMLElement | null> }) {
  const supported = useSyncExternalStore(
    subscribe,
    () => document.fullscreenEnabled === true,
    () => false,
  );
  const active = useSyncExternalStore(
    subscribe,
    () => Boolean(document.fullscreenElement),
    () => false,
  );

  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await target.current?.requestFullscreen();
    } catch {
      // Refused by the browser: the piano already fills the window.
    }
  };

  // The empty box keeps the sounds centred.
  if (!supported) return <div className="size-11" />;
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-11"
      aria-label={active ? "Exit full screen" : "Full screen"}
      onClick={toggle}
    >
      {active ? <MinimizeIcon className="size-5" /> : <MaximizeIcon className="size-5" />}
    </Button>
  );
}
