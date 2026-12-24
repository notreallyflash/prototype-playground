"use client";

import { useId } from "react";
import { ControlPanelLayout } from "@/components/control-panel/control-panel";
import { useLook } from "@/components/nightwire/use-look";
import { LookControls } from "./look-controls";
import { Preview } from "./preview";
import { randomLook } from "./random.mjs";

/** `linked`: on the signed-in page, where Nightwire can be opened. */
export function NightwireTuner({ linked }: { linked: boolean }) {
  const [look, setLook, resetLook] = useLook();
  return (
    <ControlPanelLayout
      stage={<Preview look={look} linked={linked} />}
      controls={<Controls look={look} onChange={setLook} />}
      onReset={resetLook}
      onRandomize={() => setLook(randomLook(look))}
      // Exception to the default bottom sheet: you must see the preview
      // change while tuning, so the controls sit in flow below it.
      mobile="drawer"
    />
  );
}

/** The layout renders its controls twice (side panel and drawer); each copy gets its own id. */
function Controls(props: Omit<Parameters<typeof LookControls>[0], "id">) {
  return <LookControls id={useId()} {...props} />;
}
