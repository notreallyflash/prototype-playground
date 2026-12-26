import { cn } from "@/lib/utils";
import type { Note } from "./types";

type PianoKeyProps = {
  note: Note;
  /** Letter on the key. White keys only. */
  label?: string;
  pressed: boolean;
  /** Assistive tech only; PianoKeyboard handles pointers, Enter and Space. */
  onActivate: (note: Note) => void;
};

export function PianoKey({ note, label, pressed, onActivate }: PianoKeyProps) {
  const isWhite = label !== undefined;
  return (
    <button
      type="button"
      data-note={note.id}
      data-pressed={pressed || undefined}
      aria-label={note.name}
      onClick={(e) => e.detail === 0 && onActivate(note)}
      className={cn(
        "flex items-end justify-center shadow-[inset_0_-0.75rem_0_var(--border)] transition duration-150 ease-out focus-visible:outline-4 focus-visible:-outline-offset-10 data-pressed:focus-visible:outline-accent-foreground motion-reduce:transition-none",
        "data-pressed:translate-y-1 data-pressed:bg-accent data-pressed:text-accent-foreground data-pressed:duration-50 motion-reduce:data-pressed:translate-y-0",
        // High Contrast drops backgrounds and shadows, so draw keys with system colours.
        "forced-colors:border forced-colors:data-pressed:forced-color-adjust-none forced-colors:data-pressed:bg-[Highlight] forced-colors:data-pressed:text-[HighlightText]",
        isWhite
          ? "size-full rounded-3xl bg-card pb-8 text-4xl font-semibold text-card-foreground focus-visible:outline-card-foreground sm:text-5xl"
          : "absolute top-0 right-0 z-10 h-[56%] w-[64%] min-w-11 translate-x-1/2 rounded-b-2xl bg-primary focus-visible:outline-card forced-colors:bg-[ButtonText]",
      )}
    >
      {label}
    </button>
  );
}
