"use client";

import { useState } from "react";
import { XIcon } from "lucide-react";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { Button } from "@/components/ui/button";
import { PRESETS } from "./data";
import { MAX_NAME, MAX_SAVED, cleanName, sameDoc, sanitizeSaved, startFrom } from "./design.mjs";
import { PickButton } from "./pick-button";
import type { Doc, SavedLook } from "./types";
import type { Change } from "./use-design";

const NONE: SavedLook[] = [];

/** The presets, and whole designs saved under a name in this browser. */
export function LookList({ doc, onChange }: { doc: Doc; onChange: Change }) {
  const [saved, setSaved] = usePersistentState<SavedLook[]>("nightwire-tuner:looks", NONE, sanitizeSaved);
  const [name, setName] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const clean = cleanName(name);
  const exists = saved.some((look) => look.name === clean);
  const full = saved.length >= MAX_SAVED && !exists;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm text-muted-foreground">Looks</h2>
      <div role="group" aria-label="Presets" className="grid grid-cols-2 gap-2">
        {PRESETS.map(({ id, label, look }) => {
          const preset = startFrom(look);
          return <PickButton key={id} selected={sameDoc(preset, doc)} onClick={() => onChange(preset, label)}>{label}</PickButton>;
        })}
      </div>
      {saved.length > 0 && (
        <ul aria-label="Saved looks" className="flex flex-col gap-2">
          {saved.map((look) => (
            <li key={look.name} className="flex gap-2">
              {deleting === look.name ? (
                <>
                  <Button variant="destructive" className="h-11 min-w-0 flex-1" onClick={() => { setSaved(saved.filter((other) => other !== look)); setDeleting(null); }}>
                    <span className="truncate">Delete {look.name}</span>
                  </Button>
                  <Button variant="outline" className="h-11" onClick={() => setDeleting(null)}>Keep</Button>
                </>
              ) : (
                <>
                  <PickButton selected={sameDoc(look.doc, doc)} onClick={() => onChange(startFrom(look.doc.look, look.doc.design), look.name)} className="min-w-0 flex-1 truncate">{look.name}</PickButton>
                  <Button variant="ghost" size="icon" className="size-11" aria-label={`Delete ${look.name}`} onClick={() => setDeleting(look.name)}>
                    <XIcon aria-hidden />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!clean || full) return;
          setSaved(exists ? saved.map((look) => (look.name === clean ? { name: clean, doc } : look)) : [...saved, { name: clean, doc }]);
          setName("");
        }}
      >
        <input aria-label="Name for this look" placeholder="Name this look" value={name} maxLength={MAX_NAME} onChange={(event) => setName(event.target.value)} className="h-11 min-w-0 flex-1 rounded-lg border bg-transparent px-3 text-base sm:text-sm" />
        <Button type="submit" variant="outline" className="h-11" disabled={!clean || full}>{exists ? "Replace" : "Save"}</Button>
      </form>
      {full && <p className="text-sm text-muted-foreground">{MAX_SAVED} looks is the most. Delete one first.</p>}
    </section>
  );
}
