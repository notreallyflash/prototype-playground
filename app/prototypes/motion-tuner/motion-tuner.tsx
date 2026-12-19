"use client";

import { useState } from "react";
import { ControlPanelLayout } from "@/components/control-panel/control-panel";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { DEFAULT_SETTINGS, STORAGE_KEY } from "./data";
import { randomSettings, sanitizeSettings } from "./easing";
import { MotionControls } from "./motion-controls";
import { MotionStage } from "./motion-stage";

export function MotionTuner() {
  const [settings, setSettings, resetSettings] = usePersistentState(
    STORAGE_KEY,
    DEFAULT_SETTINGS,
    sanitizeSettings,
  );
  const [replayCount, setReplayCount] = useState(0);

  return (
    <ControlPanelLayout
      stage={
        <MotionStage
          settings={settings}
          replayCount={replayCount}
          onReplay={() => setReplayCount((n) => n + 1)}
        />
      }
      controls={<MotionControls settings={settings} onChange={setSettings} />}
      onReset={resetSettings}
      onRandomize={() => setSettings(randomSettings())}
      // Exception to the default bottom sheet: you must see the object move
      // while tuning, so the controls sit in flow below the stage.
      mobile="drawer"
    />
  );
}
