"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { cn } from "@/lib/utils";
import { DEFAULT_PRESET, STORAGE_KEY } from "./data";
import { FullscreenButton } from "./fullscreen-button";
import { getPreset, sanitizePreset } from "./notes";
import { PianoKeyboard } from "./piano-keyboard";
import { PresetPicker } from "./preset-picker";
import styles from "./theme.module.css";
import { usePiano } from "./use-piano";

export function PurplePiano({ title }: { title: string }) {
  const rootRef = useRef<HTMLElement>(null);
  const [presetId, setPresetId] = usePersistentState(
    STORAGE_KEY,
    DEFAULT_PRESET,
    sanitizePreset,
  );
  const { pressed, press, release, cancel } = usePiano(getPreset(presetId));

  return (
    <main
      ref={rootRef}
      className={cn(
        styles.theme,
        "flex h-dvh flex-col overflow-hidden bg-background text-foreground",
      )}
    >
      <h1 className="sr-only">{title}</h1>
      <div className="flex shrink-0 items-center justify-between p-2">
        <Link
          href="/"
          aria-label="Back to gallery"
          data-thumbnail-hide
          className="flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-4 focus-visible:ring-ring focus-visible:outline-hidden active:bg-muted"
        >
          <ArrowLeftIcon className="size-5" />
        </Link>
        <PresetPicker activeId={presetId} onPick={setPresetId} />
        <div data-thumbnail-hide>
          <FullscreenButton target={rootRef} />
        </div>
      </div>
      <PianoKeyboard
        pressed={pressed}
        onPress={press}
        onRelease={release}
        onCancel={cancel}
      />
    </main>
  );
}
