import type { Note, PresetId, SoundPreset, WhiteKey } from "./types";

export const STORAGE_KEY = "purple-piano:preset";

/**
 * One octave, split where a piano has no black key (E–F). Wide screens join
 * the groups into one row; tall screens stack them so keys stay big.
 */
export const KEY_GROUPS: WhiteKey[][] = [
  [
    {
      id: "C4", midi: 60, name: "C", label: "C", code: "KeyA",
      sharp: { id: "C#4", midi: 61, name: "C sharp", code: "KeyW" },
    },
    {
      id: "D4", midi: 62, name: "D", label: "D", code: "KeyS",
      sharp: { id: "D#4", midi: 63, name: "D sharp", code: "KeyE" },
    },
    { id: "E4", midi: 64, name: "E", label: "E", code: "KeyD" },
  ],
  [
    {
      id: "F4", midi: 65, name: "F", label: "F", code: "KeyF",
      sharp: { id: "F#4", midi: 66, name: "F sharp", code: "KeyT" },
    },
    {
      id: "G4", midi: 67, name: "G", label: "G", code: "KeyG",
      sharp: { id: "G#4", midi: 68, name: "G sharp", code: "KeyY" },
    },
    {
      id: "A4", midi: 69, name: "A", label: "A", code: "KeyH",
      sharp: { id: "A#4", midi: 70, name: "A sharp", code: "KeyU" },
    },
    { id: "B4", midi: 71, name: "B", label: "B", code: "KeyJ" },
    { id: "C5", midi: 72, name: "High C", label: "C", code: "KeyK" },
  ],
];

export const NOTES: Note[] = KEY_GROUPS.flat().flatMap((key) =>
  key.sharp ? [key, key.sharp] : [key],
);

export const DEFAULT_PRESET: PresetId = "cuddle";

export const PRESETS: SoundPreset[] = [
  {
    id: "cuddle",
    label: "Cuddle",
    partials: [
      { type: "triangle", ratio: 1, gain: 0.8 },
      { type: "sine", ratio: 2, gain: 0.2 },
    ],
    attack: 0.012, decay: 1.6, sustain: 0, release: 0.5, cutoff: 1400,
  },
  {
    id: "cloud",
    label: "Cloud",
    partials: [
      { type: "triangle", ratio: 0.997, gain: 0.4 },
      { type: "triangle", ratio: 1.003, gain: 0.4 },
      { type: "sine", ratio: 2, gain: 0.2 },
    ],
    attack: 0.15, decay: 0.8, sustain: 0.6, release: 1.2, cutoff: 900,
  },
  {
    id: "twinkle",
    label: "Twinkle",
    partials: [
      { type: "sine", ratio: 2, gain: 0.7 },
      { type: "sine", ratio: 4, gain: 0.2 },
      { type: "sine", ratio: 6, gain: 0.1 },
    ],
    attack: 0.008, decay: 1.2, sustain: 0, release: 0.9, cutoff: 4000,
  },
  {
    id: "bubble",
    label: "Bubble",
    partials: [
      { type: "sine", ratio: 1, gain: 0.85 },
      { type: "sine", ratio: 2, gain: 0.15 },
    ],
    attack: 0.015, decay: 0.5, sustain: 0, release: 0.25, cutoff: 2500,
    glideFrom: 0.6,
  },
];
