"use client";

import { useEffect, useMemo, useState } from "react";
import { ControlPanelLayout } from "@/components/control-panel/control-panel";
import { markCss, toCss } from "./css.mjs";
import { DEFAULT_DOC, startFrom } from "./design.mjs";
import { DEFAULT_ELEMENT, VARIANTS, elementById, partSelector } from "./elements.mjs";
import { Inspector } from "./inspector";
import { Layers } from "./layers";
import { PickButton } from "./pick-button";
import { Preview } from "./preview";
import { randomLook } from "./random.mjs";
import { SystemPanel } from "./system-panel";
import { Toolbar } from "./toolbar";
import type { Mode } from "./toolbar";
import type { Scope } from "./types";
import { useDesign } from "./use-design";
import { useInspected } from "./use-inspected";

/** `linked`: on the signed-in page, where Nightwire can be opened. */
export function NightwireTuner({ linked }: { linked: boolean }) {
  const { doc, change, undo, redo } = useDesign();
  const [tab, setTab] = useState<"element" | "system">("element");
  const [mode, setMode] = useState<Mode>("select");
  const [original, setOriginal] = useState(false);
  const [selected, setSelected] = useState<string | null>(DEFAULT_ELEMENT);
  const [wanted, setWanted] = useState<Scope>("all");
  const [stage, setStage] = useState<HTMLElement | null>(null);

  const element = elementById(selected);
  const inspected = useInspected(stage, element);
  const variant = VARIANTS[element?.part ?? "row"].find(({ id }) => id === (element?.variant ?? inspected?.variant)) ?? null;
  // A row has no variants, and a week block is only ever a variant.
  const scope: Scope = wanted === "variant" && !variant ? "all" : wanted === "one" && element?.variant ? "variant" : wanted;
  const target = element && { part: element.part, variant: variant?.id ?? null, element: element.id };

  const select = (id: string | null, reach?: Scope) => {
    setSelected(id);
    if (reach) setWanted(reach);
    if (id) setTab("element");
    // Chosen from a list it may be out of sight; pressed in the preview it isn't.
    const found = elementById(id);
    if (found) stage?.querySelector(found.selector)?.scrollIntoView({ block: "nearest" });
  };
  const edit: typeof change = (...args) => {
    setOriginal(false);
    change(...args);
  };

  const css = useMemo(() => toCss(doc), [doc]);
  const marks = element && mode === "select" && !original
    ? markCss(element.selector, scope === "all" ? partSelector(element.part) : scope === "variant" ? (variant?.selector ?? null) : null)
    : "";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const at = event.target as HTMLElement;
      if (event.defaultPrevented) return;
      if (event.key === "Escape" && !at.closest("[role=dialog]")) return setSelected(null);
      // A text field has an undo of its own.
      if (at.matches("textarea, input:not([type=range], [type=radio], [type=color])")) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const step = key === "z" ? (event.shiftKey ? redo : undo) : key === "y" ? redo : null;
      if (!step) return;
      event.preventDefault();
      step.run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    // --tool: Trail's signal colour, for use inside Nightwire's theme, which has its own.
    <div className="flex min-h-0 flex-1 flex-col [--tool:var(--signal)]">
      <ControlPanelLayout
        stage={
          <>
            <Toolbar mode={mode} onMode={setMode} original={original} onOriginal={setOriginal} undo={undo} redo={redo} linked={linked} />
            <div className="flex min-h-0 flex-1">
              <Layers design={doc.design} selected={element} onSelect={select} />
              <Preview
                ref={setStage}
                look={original ? DEFAULT_DOC.look : doc.look}
                css={`${original ? "" : css}\n${marks}`}
                mode={mode}
                onSelect={select}
              />
            </div>
          </>
        }
        controls={
          <div className="flex flex-col gap-5">
            <div role="group" aria-label="Edit" className="grid grid-cols-2 gap-2">
              <PickButton selected={tab === "element"} onClick={() => setTab("element")} className="text-center">Element</PickButton>
              <PickButton selected={tab === "system"} onClick={() => setTab("system")} className="text-center">Design system</PickButton>
            </div>
            {tab === "system" ? (
              <SystemPanel doc={doc} onChange={edit} />
            ) : (
              <Inspector doc={doc} element={element} target={target} variant={variant} inspected={inspected} scope={scope} onScope={setWanted} onSelect={select} onChange={edit} />
            )}
          </div>
        }
        onReset={() => edit(DEFAULT_DOC, "Reset")}
        onRandomize={() => edit(startFrom(randomLook(doc.look), doc.design), "Randomize")}
        // Exception to the default bottom sheet: you must see the preview
        // change while tuning, so the controls sit in flow below it.
        mobile="drawer"
        barLabels
      />
    </div>
  );
}
