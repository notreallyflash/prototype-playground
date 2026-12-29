"use client";

import { useState } from "react";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { DEFAULT_LOOK } from "@/components/nightwire/look.mjs";
import { useLook } from "@/components/nightwire/use-look";
import { EMPTY_DESIGN, sameDoc, sanitizeDesign } from "./design.mjs";
import { NO_HISTORY, record, redo, undo } from "./history.mjs";
import type { Design, Doc } from "./types";

/** `key` names what changed, so a drag is one undo step; without it a change is always its own. */
export type Change = (next: Doc, label: string, key?: string) => void;

/** The saved document with its history. The look is Nightwire's own saved look; the rest is the workbench's. */
export function useDesign() {
  const [look, setLook, resetLook] = useLook();
  const [design, setDesign, resetDesign] = usePersistentState<Design>("nightwire-tuner:design", EMPTY_DESIGN, sanitizeDesign);
  const [history, setHistory] = useState(NO_HISTORY);
  const doc: Doc = { look, design };

  const save = (next: Doc) => {
    // Back at the original, nothing stays stored.
    if (sameDoc({ look: next.look, design: EMPTY_DESIGN }, { look: DEFAULT_LOOK, design: EMPTY_DESIGN })) resetLook();
    else setLook(next.look);
    if (Object.values(next.design).every((level) => Object.keys(level).length === 0)) resetDesign();
    else setDesign(next.design);
  };
  const change: Change = (next, label, key) => {
    if (sameDoc(doc, next)) return;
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
