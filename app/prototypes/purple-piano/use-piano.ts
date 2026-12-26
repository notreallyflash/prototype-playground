"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { noteForCode } from "./notes";
import { SoftSynth, type Voice } from "./soft-synth";
import type { Note, NoteId, SoundPreset } from "./types";

/**
 * Gestures that let a browser start audio. A finger landing is not one of
 * them, only lifting it is, so the very first touch sounds on release.
 */
const UNLOCK_EVENTS = ["pointerup", "touchend", "keydown"] as const;

type Held = { noteId: NoteId; voice: Voice | undefined };

/**
 * Plays notes and tracks which keys are down. Each finger, mouse or computer
 * key is its own `source`, so several can play at once.
 */
export function usePiano(preset: SoundPreset) {
  const synthRef = useRef<SoftSynth | null>(null);
  const heldRef = useRef(new Map<string, Held>());
  const [pressed, setPressed] = useState<ReadonlySet<NoteId>>(new Set());

  const syncPressed = useCallback(() => {
    setPressed(new Set([...heldRef.current.values()].map((h) => h.noteId)));
  }, []);

  const getSynth = useCallback(() => {
    synthRef.current ??= new SoftSynth();
    synthRef.current.unlock();
    return synthRef.current;
  }, []);

  const letGo = useCallback(
    (source: string, how: keyof Voice) => {
      const held = heldRef.current.get(source);
      if (!held) return;
      held.voice?.[how]();
      heldRef.current.delete(source);
      syncPressed();
    },
    [syncPressed],
  );
  /** The key was let go. */
  const release = useCallback((source: string) => letGo(source, "stop"), [letGo]);
  /** The finger slid off, or the browser took the touch away. */
  const cancel = useCallback((source: string) => letGo(source, "cancel"), [letGo]);

  const press = useCallback(
    (source: string, note: Note) => {
      const held = heldRef.current.get(source);
      if (held?.noteId === note.id) return;
      held?.voice?.cancel();

      let voice: Voice | undefined;
      try {
        voice = getSynth().play(note.midi, preset);
      } catch {
        // No Web Audio: the keys still move, silently.
      }
      heldRef.current.set(source, { noteId: note.id, voice });
      syncPressed();
    },
    [getSynth, preset, syncPressed],
  );

  // Any gesture on the page starts audio, so it is ready before the next key.
  // Stays attached: phones suspend audio again in the background.
  useEffect(() => {
    const unlock = () => {
      try {
        getSynth();
      } catch {
        // No Web Audio.
      }
    };
    for (const type of UNLOCK_EVENTS) window.addEventListener(type, unlock, true);
    return () => {
      for (const type of UNLOCK_EVENTS) window.removeEventListener(type, unlock, true);
    };
  }, [getSynth]);

  // Computer keyboard: A–K are the white keys, the row above is the black ones.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const note = noteForCode(e.code);
      if (note) press(e.code, note);
    };
    const onKeyUp = (e: KeyboardEvent) => release(e.code);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [press, release]);

  // Leaving the page swallows the "up" events, so let go of everything.
  useEffect(() => {
    const held = heldRef.current;
    const releaseAll = () => [...held.keys()].forEach(cancel);
    const onVisibility = () => document.hidden && releaseAll();
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [cancel]);

  useEffect(
    () => () => {
      synthRef.current?.close();
      synthRef.current = null;
    },
    [],
  );

  return { pressed, press, release, cancel };
}
