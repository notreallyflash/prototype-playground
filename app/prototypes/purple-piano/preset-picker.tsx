import type { ComponentType } from "react";
import { CloudIcon, DropletIcon, HeartIcon, StarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { PRESETS } from "./data";
import type { PresetId } from "./types";

// Pictures, because many players can't read yet.
const ICONS: Record<PresetId, ComponentType<{ className?: string }>> = {
  cuddle: HeartIcon,
  cloud: CloudIcon,
  twinkle: StarIcon,
  bubble: DropletIcon,
};

type PresetPickerProps = {
  activeId: PresetId;
  onPick: (id: PresetId) => void;
};

export function PresetPicker({ activeId, onPick }: PresetPickerProps) {
  return (
    <div role="group" aria-label="Sounds" className="flex gap-1.5 sm:gap-2">
      {PRESETS.map(({ id, label }) => {
        const Icon = ICONS[id];
        return (
          <button
            key={id}
            type="button"
            aria-pressed={id === activeId}
            // Browsers send no click for a second finger, so also pick on
            // pointer down: the sound can change while a key is held.
            onPointerDown={(e) => e.button === 0 && onPick(id)}
            onClick={() => onPick(id)}
            className={cn(
              "flex h-12 min-w-12 touch-manipulation items-center justify-center gap-2 rounded-full font-medium transition-colors focus-visible:ring-4 focus-visible:ring-ring focus-visible:outline-hidden sm:px-4",
              id === activeId
                ? "bg-foreground text-background forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:ring-[CanvasText] forced-colors:text-[HighlightText]"
                : "bg-muted text-muted-foreground hover:text-foreground active:bg-card active:text-card-foreground",
            )}
          >
            <Icon className="size-5" />
            <span className="sr-only sm:not-sr-only">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
