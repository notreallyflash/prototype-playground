"use client";

import { ControlPanelLayout } from "@/components/control-panel/control-panel";
import { BROWSER_DEFAULT, randomSettings } from "./easing.mjs";
import { MotionStage } from "./motion-stage";
import { TunerPanel } from "./tuner-panel";
import { useTuner } from "./use-tuner";

/**
 * Owns the only copy of the values. The graph, the fields, the preview and
 * the CSS are all drawn from `settings`, so they can't disagree.
 */
export function MotionTuner() {
  const tuner = useTuner();
  const { settings, compared } = tuner;

  return (
    <ControlPanelLayout
      stage={
        <>
          <MotionStage
            settings={settings}
            compared={compared}
            name={tuner.name}
            comparedName={tuner.comparedName}
            onCurveChange={(curve) => tuner.shape({ ...settings, curve })}
            onPick={tuner.pick}
            onCompareDefault={() => tuner.compare(compared ? null : BROWSER_DEFAULT)}
          />
          <p role="status" className="sr-only">
            {tuner.undone}
          </p>
        </>
      }
      controls={<TunerPanel tuner={tuner} />}
      onUndo={tuner.undo}
      canUndo={tuner.canUndo}
      onReset={tuner.reset}
      onRandomize={() => tuner.randomize(randomSettings())}
      barLabels
      // Exception to the default bottom sheet: you must see the object move
      // while tuning, so the controls sit in flow below the stage.
      mobile="drawer"
    />
  );
}
