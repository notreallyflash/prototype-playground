"use client";

import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { KEY_GROUPS } from "./data";
import { findNote } from "./notes";
import { PianoKey } from "./piano-key";
import type { Note, NoteId } from "./types";

/** How long a key stays down when assistive tech activates it. */
const TAP_MS = 250;

type PianoKeyboardProps = {
  pressed: ReadonlySet<NoteId>;
  onPress: (source: string, note: Note) => void;
  onRelease: (source: string) => void;
  onCancel: (source: string) => void;
};

function noteAt(x: number, y: number): Note | undefined {
  const key = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-note]");
  return findNote(key?.dataset.note);
}

const isActivationKey = (e: KeyboardEvent) =>
  e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Space";

const sourceOf = (e: PointerEvent) => `pointer-${e.pointerId}`;

export function PianoKeyboard({ pressed, onPress, onRelease, onCancel }: PianoKeyboardProps) {
  const tapCount = useRef(0);

  // One handler for the whole keyboard, so fingers can slide between keys.
  const follow = (e: PointerEvent) => {
    const note = noteAt(e.clientX, e.clientY);
    if (note) onPress(sourceOf(e), note);
    else onCancel(sourceOf(e));
  };
  const activate = (note: Note) => {
    const source = `tap-${tapCount.current++}`;
    onPress(source, note);
    setTimeout(() => onRelease(source), TAP_MS);
  };
  // Enter and Space hold the focused key down like a finger does. A plain
  // click would retrigger on auto-repeat. usePiano releases it on key up.
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!isActivationKey(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    const note = findNote((e.target as HTMLElement).dataset.note);
    if (!note) return;
    e.preventDefault();
    if (!e.repeat) onPress(e.code, note);
  };
  const key = (note: Note, label?: string) => (
    <PianoKey
      note={note}
      label={label}
      pressed={pressed.has(note.id)}
      onActivate={activate}
    />
  );

  return (
    <div
      role="group"
      aria-label="Piano keys"
      className="flex min-h-0 flex-1 touch-none flex-col gap-3 px-2 pb-3 select-none [-webkit-touch-callout:none] landscape:flex-row landscape:gap-0"
      onKeyDown={onKeyDown}
      // Firefox clicks on Space key up, even if key down was prevented.
      onKeyUp={(e) => isActivationKey(e) && e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        follow(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) follow(e);
      }}
      onPointerUp={(e) => onRelease(sourceOf(e))}
      onPointerCancel={(e) => onCancel(sourceOf(e))}
      onLostPointerCapture={(e) => onCancel(sourceOf(e))}
      onContextMenu={(e) => e.preventDefault()}
    >
      {KEY_GROUPS.map((group) => (
        <div
          key={group[0].id}
          className="flex min-h-0 flex-1 landscape:flex-(--keys)"
          style={{ "--keys": group.length } as CSSProperties}
        >
          {group.map(({ label, sharp, ...note }) => (
            <div key={note.id} className="relative min-w-0 flex-1 px-0.5">
              {key(note, label)}
              {sharp && key(sharp)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
