"use client";

import { useState } from "react";
import { ControlPanelLayout } from "@/components/control-panel/control-panel";
import type { PartId } from "@/components/nightwire/look.mjs";
import { useLook } from "@/components/nightwire/use-look";
import { LookControls } from "./look-controls";
import { Preview } from "./preview";
import { randomLook } from "./random.mjs";

/** `linked`: on the signed-in page, where Nightwire can be opened. */
export function NightwireTuner({ linked }: { linked: boolean }) {
  const [look, setLook, resetLook] = useLook();
  // Null until a component is chosen, so nothing is outlined at first.
  const [picked, setPicked] = useState<PartId | null>(null);
  return (
    <ControlPanelLayout
      stage={<Preview look={look} linked={linked} marked={picked} onPick={setPicked} />}
      controls={<LookControls look={look} onChange={setLook} selected={picked ?? "button"} onSelect={setPicked} />}
      onReset={resetLook}
      onRandomize={() => setLook(randomLook(look))}
      // Exception to the default bottom sheet: you must see the preview
      // change while tuning, so the controls sit in flow below it.
      mobile="drawer"
    />
  );
}
