"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { PlayIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import styles from "./demo.module.css";
import { toCssEasing } from "./easing.mjs";
import type { MotionSettings, UseId } from "./types";

const line = "block h-1.5 rounded-full bg-muted-foreground/40";

const PARTS: Record<UseId, React.ReactNode> = {
  button: <span className={cn(styles.button, "rounded-lg bg-primary px-5 py-2.5 font-medium text-primary-foreground")}>Save</span>,
  card: (
    <span className={cn(styles.card, "flex w-36 flex-col gap-2 rounded-xl border bg-card p-4")}>
      <span className={cn(line, "w-3/4")} />
      <span className={cn(line, "w-1/2")} />
    </span>
  ),
  dialog: (
    <span className={cn(styles.dialog, "flex w-44 flex-col gap-2 rounded-xl border bg-card p-4")}>
      <span className={cn(line, "w-2/3")} />
      <span className="h-5 w-14 self-end rounded-md bg-primary" />
    </span>
  ),
  page: (
    <span className={cn(styles.page, "flex w-52 flex-col gap-2 self-end rounded-t-xl border border-b-0 bg-card p-4 pb-8")}>
      <span className={cn(line, "h-3 w-1/2")} />
      <span className={line} />
      <span className={cn(line, "w-5/6")} />
    </span>
  ),
};

/** The easing in one of its places: runs when shown, again on Play, and there and back. */
export function UseDemo({ use, settings }: { use: UseId; settings: MotionSettings }) {
  const [runs, setRuns] = useState(0);
  useEffect(() => {
    // Seen at rest first, then moving.
    const timer = setTimeout(() => setRuns(1), 250);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      data-demo={use}
      style={{ "--motion-duration": `${settings.duration}ms`, "--motion-ease": toCssEasing(settings.curve) } as CSSProperties}
      className="relative h-32 shrink-0 overflow-hidden rounded-xl bg-muted"
    >
      {/* A page animates as it arrives, so each run is a new one. */}
      <div key={use === "page" ? runs : 0} aria-hidden className={cn("flex h-full items-center justify-center", runs % 2 === 1 && styles.on)}>
        {PARTS[use]}
      </div>
      <Button variant="ghost" className="absolute right-1 bottom-1 size-11" aria-label="Play the example" onClick={() => setRuns(runs + 1)}>
        <PlayIcon />
      </Button>
    </div>
  );
}
