"use client";

import { useState } from "react";
import { ControlPanelLayout } from "@/components/control-panel/control-panel";
import type { Look, PartId } from "@/components/nightwire/look.mjs";
import { useLook } from "@/components/nightwire/use-look";
import { LookControls } from "./look-controls";
import { LookUndo } from "./look-undo";
import { Preview } from "./preview";
import { randomLook } from "./random.mjs";

const MAX_UNDO = 50;

/** `linked`: on the signed-in page, where Nightwire can be opened. */
export function NightwireTuner({ linked }: { linked: boolean }) {
  const [look, setLook, resetLook] = useLook();
  // Null until a component is chosen, so nothing is outlined at first.
  const [picked, setPicked] = useState<PartId | null>(null);
  // Looks replaced whole by a preset, Randomize or Reset, latest last.
  const [replaced, setReplaced] = useState<{ look: Look; by: string }[]>([]);
  const last = replaced.at(-1);
  const replacing = (by: string) => setReplaced([...replaced.slice(1 - MAX_UNDO), { look, by }]);
  return (
    <ControlPanelLayout
      stage={
        <>
          <Preview look={look} linked={linked} marked={picked} onPick={setPicked} />
          <LookUndo
            by={last?.by ?? null}
            onUndo={() => {
              if (!last) return;
              setLook(last.look);
              setReplaced(replaced.slice(0, -1));
            }}
          />
        </>
      }
      controls={
        <LookControls
          look={look}
          onChange={setLook}
          onPreset={(preset) => {
            replacing(preset.label);
            setLook(preset.look);
          }}
          selected={picked ?? "button"}
          onSelect={setPicked}
        />
      }
      onReset={() => {
        replacing("Reset");
        resetLook();
      }}
      onRandomize={() => {
        replacing("Randomize");
        setLook(randomLook(look));
      }}
      // Exception to the default bottom sheet: you must see the preview
      // change while tuning, so the controls sit in flow below it.
      mobile="drawer"
    />
  );
}
