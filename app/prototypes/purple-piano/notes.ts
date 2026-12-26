// Pure logic: no React, no DOM. Safe to unit test.
import { DEFAULT_PRESET, NOTES, PRESETS } from "./data";
import type { Note, PresetId, SoundPreset } from "./types";

const BY_ID = new Map<string, Note>(NOTES.map((n) => [n.id, n]));
const BY_CODE = new Map<string, Note>(NOTES.map((n) => [n.code, n]));

export const findNote = (id: string | undefined) => BY_ID.get(id ?? "");
export const noteForCode = (code: string) => BY_CODE.get(code);

/** Equal temperament, A4 = 440 Hz. */
export function frequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function getPreset(id: PresetId): SoundPreset {
  return PRESETS.find((p) => p.id === id) ?? PRESETS[0];
}

/** Turns stored data (possibly old or corrupt) into a valid preset id. */
export function sanitizePreset(stored: unknown): PresetId {
  return PRESETS.find((p) => p.id === stored)?.id ?? DEFAULT_PRESET;
}
