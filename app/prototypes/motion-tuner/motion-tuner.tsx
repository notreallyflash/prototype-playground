"use client";

import { ControlPanelLayout } from "@/components/control-panel/control-panel";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { COMPARE_KEY, DEFAULT_SETTINGS, SETTINGS_KEY } from "./data.mjs";
import { BROWSER_DEFAULT, randomSettings, sanitizeCurve, sanitizeSettings } from "./easing.mjs";
import { MotionStage } from "./motion-stage";
import { TunerPanel } from "./tuner-panel";
import type { Bezier } from "./types";

/**
 * Owns the only copy of the values. The graph, the fields, the preview and
 * the CSS are all drawn from `settings`, so they can't disagree.
 */
export function MotionTuner() {
  const [settings, setSettings, resetSettings] = usePersistentState(SETTINGS_KEY, DEFAULT_SETTINGS, sanitizeSettings);
  const [compared, setCompared, clearCompared] = usePersistentState<Bezier | null>(COMPARE_KEY, null, sanitizeCurve);

  const swap = () => {
    if (!compared) return;
    setCompared(settings.curve);
    setSettings({ ...settings, curve: compared });
  };

  return (
    <ControlPanelLayout
      stage={
        <MotionStage
          settings={settings}
          compared={compared}
          onCurveChange={(curve) => setSettings({ ...settings, curve })}
          onCompareDefault={() => (compared ? clearCompared() : setCompared(BROWSER_DEFAULT))}
        />
      }
      controls={
        <TunerPanel
          settings={settings}
          compared={compared}
          onChange={setSettings}
          onCompare={(curve) => (curve ? setCompared(curve) : clearCompared())}
          onSwap={swap}
        />
      }
      onReset={() => {
        resetSettings();
        clearCompared();
      }}
      onRandomize={() => setSettings(randomSettings())}
      // Exception to the default bottom sheet: you must see the object move
      // while tuning, so the controls sit in flow below the stage.
      mobile="drawer"
    />
  );
}
