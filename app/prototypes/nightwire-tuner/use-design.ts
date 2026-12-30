"use client";

import { useState } from "react";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { DEFAULT_LOOK, sanitizeLook } from "@/components/nightwire/look.mjs";
import type { Look } from "@/components/nightwire/look.mjs";
import { useLook } from "@/components/nightwire/use-look";
import { PRESETS } from "./data";
import { EMPTY_DESIGN, guessStart, sameDoc, sanitizeDesign, startFrom } from "./design.mjs";
import { NO_HISTORY, record, redo, undo } from "./history.mjs";
import type { Design, Doc } from "./types";

/** `key` names what changed, so a drag is one undo step; without it a change is always its own. */
export type Change = (next: Doc, label: string, key?: string) => void;

const sameLook = (a: Look, b: Look) => sameDoc(startFrom(a), startFrom(b));
/** Null until something was chosen or changed. */
const sanitizeStart = (stored: unknown): Look | null => (stored === null ? null : sanitizeLook(stored));

/** The saved document with its history. The look is Nightwire's own saved look; the rest is the workbench's. */
export function useDesign() {
  const [look, setLook, resetLook] = useLook();
  const [design, setDesign, resetDesign] = usePersistentState<Design>("nightwire-tuner:design", EMPTY_DESIGN, sanitizeDesign);
  const [start, setStart, resetStart] = usePersistentState<Look | null>("nightwire-tuner:start", null, sanitizeStart);
  const [history, setHistory] = useState(NO_HISTORY);
  // A look can have been stored before starts were.
  const doc: Doc = { look, design, start: start ?? guessStart(look, PRESETS) };

  const save = (next: Doc) => {
    // Back at the original, nothing stays stored.
    if (sameLook(next.look, DEFAULT_LOOK)) resetLook();
    else setLook(next.look);
    if (sameLook(next.start, DEFAULT_LOOK)) resetStart();
    else setStart(next.start);
    if (Object.values(next.design).every((level) => Object.keys(level).length === 0)) resetDesign();
    else setDesign(next.design);
  };
  const change: Change = (next, label, key) => {
    if (sameDoc(doc, next) && sameLook(doc.start, next.start)) return;
    const now = Date.now();
    setHistory((before) => record(before, doc, label, key ?? null, now));
    save(next);
  };
  const step = (to: ReturnType<typeof undo>) => {
    if (!to) return;
    setHistory(to.history);
    save(to.doc);
  };

  return {
    doc,
    change,
    undo: { label: history.past.at(-1)?.label ?? null, run: () => step(undo(history, doc)) },
    redo: { label: history.future.at(-1)?.label ?? null, run: () => step(redo(history, doc)) },
  };
}
