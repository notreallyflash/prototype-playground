"use client";

import { useEffect, useRef, useState } from "react";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { COMPARE_KEY, DEFAULT_SETTINGS, SAVED_KEY, SAVED_MAX, SETTINGS_KEY } from "./data.mjs";
import { curveName, findPreset, sameCurve, sanitizeCurve, sanitizeSaved, sanitizeSettings } from "./easing.mjs";
import type { Bezier, MotionSettings, SavedCurve } from "./types";

type State = { settings: MotionSettings; compared: Bezier | null };
/** What Undo goes back to, and what it says it undid. */
type Step = State & { what: string; removed?: { curve: SavedCurve; index: number } };

const NO_CURVES: SavedCurve[] = [];
const STEPS_MAX = 50;
/** Small changes closer together than this are one step: a drag, a held arrow key. */
const GESTURE_MS = 600;
const SHAPING = "Change";

const sameState = (a: State, b: State) =>
  a.settings.duration === b.settings.duration &&
  sameCurve(a.settings.curve, b.settings.curve) &&
  (a.compared && b.compared ? sameCurve(a.compared, b.compared) : a.compared === b.compared);

/** The values, the curves the user saved, and the way back from every change to them. */
export function useTuner() {
  const [settings, setSettings, resetSettings] = usePersistentState(SETTINGS_KEY, DEFAULT_SETTINGS, sanitizeSettings);
  const [compared, setCompared, clearCompared] = usePersistentState<Bezier | null>(COMPARE_KEY, null, sanitizeCurve);
  const [saved, setSaved] = usePersistentState(SAVED_KEY, NO_CURVES, sanitizeSaved);
  const [steps, setSteps] = useState<Step[]>([]);
  const [undone, setUndone] = useState("");
  const lastShaped = useRef(-Infinity);

  const record = (step: Step) => {
    const now = performance.now();
    const sameGesture = step.what === SHAPING && now - lastShaped.current < GESTURE_MS;
    lastShaped.current = step.what === SHAPING ? now : -Infinity;
    setUndone("");
    if (!sameGesture) setSteps((all) => [...all, step].slice(-STEPS_MAX));
  };

  const go = (what: string, next: Partial<State>) => {
    const now = { settings, compared };
    const then = { ...now, ...next };
    if (sameState(now, then)) return;
    record({ ...now, what });
    if (then.settings !== settings) setSettings(then.settings);
    if (then.compared !== compared) {
      if (then.compared) setCompared(then.compared);
      else clearCompared();
    }
  };

  const undo = () => {
    const step = steps.at(-1);
    if (!step) return;
    setSteps(steps.slice(0, -1));
    lastShaped.current = -Infinity;
    setSettings(step.settings);
    if (step.compared) setCompared(step.compared);
    else clearCompared();
    if (step.removed) setSaved(saved.toSpliced(step.removed.index, 0, step.removed.curve));
    setUndone(`${step.what} undone`);
  };

  // Ctrl+Z or ⌘Z, except where the browser has its own: in a text field, or behind the sheet.
  const latestUndo = useRef(undo);
  useEffect(() => {
    latestUndo.current = undo;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "z" || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest("input:not([type=range]), textarea, [role=dialog]")) return;
      event.preventDefault();
      latestUndo.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const savedAs = saved.find((one) => one.duration === settings.duration && sameCurve(one.curve, settings.curve));

  return {
    settings,
    compared,
    saved,
    /** The saved curve that is on screen now, if it is one. */
    savedAs,
    undone,
    canUndo: steps.length > 0,
    name: curveName(settings.curve, saved),
    comparedName: compared && (findPreset(compared) || saved.some((one) => sameCurve(one.curve, compared)) ? curveName(compared, saved) : "Pinned curve"),
    undo,
    /** By hand: a handle, a slider, a field. */
    shape: (next: MotionSettings) => go(SHAPING, { settings: next }),
    pick: (curve: Bezier) => go("Preset", { settings: { ...settings, curve } }),
    randomize: (next: MotionSettings) => go("Randomize", { settings: next }),
    compare: (curve: Bezier | null) => go("Comparison", { compared: curve }),
    swap: () => compared && go("Swap", { settings: { ...settings, curve: compared }, compared: settings.curve }),
    /** Back to the first settings. What was saved stays. */
    reset: () => {
      go("Reset", { settings: DEFAULT_SETTINGS, compared: null });
      resetSettings();
    },
    save: () => {
      if (savedAs || saved.length >= SAVED_MAX) return;
      setSaved([...saved, { id: Math.max(0, ...saved.map((one) => one.id)) + 1, ...settings }]);
    },
    openSaved: ({ duration, curve }: SavedCurve) => go("Saved curve", { settings: { duration, curve } }),
    removeSaved: (id: number) => {
      const index = saved.findIndex((one) => one.id === id);
      if (index === -1) return;
      record({ settings, compared, what: "Removal", removed: { curve: saved[index], index } });
      setSaved(saved.toSpliced(index, 1));
    },
  };
}

export type Tuner = ReturnType<typeof useTuner>;
