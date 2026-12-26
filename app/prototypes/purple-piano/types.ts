export type NoteId =
  | "C4" | "C#4" | "D4" | "D#4" | "E4" | "F4" | "F#4"
  | "G4" | "G#4" | "A4" | "A#4" | "B4" | "C5";

export type Note = {
  id: NoteId;
  midi: number;
  /** Accessible name, e.g. "C sharp". */
  name: string;
  /** `KeyboardEvent.code` that plays it. */
  code: string;
};

/** A white key, plus the black key on its right edge if it has one. */
export type WhiteKey = Note & { label: string; sharp?: Note };

export type PresetId = "cuddle" | "cloud" | "twinkle" | "bubble";

export type Overtone = {
  type: "sine" | "triangle";
  /** Multiple of the note's frequency. */
  ratio: number;
  gain: number;
};

/** Times are in seconds. */
export type SoundPreset = {
  id: PresetId;
  label: string;
  partials: Overtone[];
  attack: number;
  decay: number;
  /** Level a held note settles at, 0–1. */
  sustain: number;
  release: number;
  /** Low-pass cutoff in Hz; lower is softer. */
  cutoff: number;
  /** Start pitch as a multiple of the note, gliding to the note itself. */
  glideFrom?: number;
};
