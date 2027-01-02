"use client";

import { useState } from "react";
import type { MouseEvent, Ref } from "react";
import { PlusIcon } from "lucide-react";
import { Choice } from "@/components/nightwire/choice";
import { addDays, isOverdue } from "@/components/nightwire/dates.mjs";
import { KitButton } from "@/components/nightwire/kit-button";
import { KitField } from "@/components/nightwire/kit-field";
import { PRIORITY_LABELS } from "@/components/nightwire/labels";
import type { Look } from "@/components/nightwire/look.mjs";
import { ProjectFilter } from "@/components/nightwire/project-filter";
import { TaskRow } from "@/components/nightwire/task-row";
import theme from "@/components/nightwire/theme.module.css";
import type { Priority, Status, Task } from "@/components/nightwire/types.mjs";
import { themed } from "@/components/nightwire/use-look";
import { useToday } from "@/components/nightwire/use-today";
import { WeekStrip } from "@/components/nightwire/week-strip";
import { cn } from "@/lib/utils";
import { previewTasks } from "./data";
import { ELEMENTS } from "./elements.mjs";
import styles from "./preview.module.css";
import type { Mode } from "./toolbar";

type PreviewProps = {
  ref: Ref<HTMLDivElement>;
  look: Look;
  /** the design on top of the look, and the selection's outline */
  css: string;
  mode: Mode;
  onSelect: (id: string | null) => void;
};

/** The element a press means: the innermost component, or the one inside the control that was pressed (a checkbox is smaller than its button). */
function elementAt({ target: pressed, currentTarget: stage, clientX: x, clientY: y }: MouseEvent<HTMLElement>): string | null {
  const target = pressed as Element;
  // A disabled button gets no clicks, so they are matched to it by position.
  const disabled = [...stage.querySelectorAll("[data-part]:disabled")].find((button) => {
    const box = button.getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  });
  const component = disabled ?? target.closest("[data-part]");
  const control = disabled ? null : target.closest("button, label");
  const inside = control && control !== component && (!component || component.contains(control)) ? control.querySelector("[data-part]") : null;
  const found = inside ?? component;
  return (found && ELEMENTS.find(({ selector }) => found.matches(selector))?.id) ?? null;
}

/** Nightwire's own components in the current design. Selecting, a press picks an element and does nothing else; trying, everything responds. Nothing is saved. */
export function Preview({ ref, look, css, mode, onSelect }: PreviewProps) {
  const today = useToday();
  const { className, style } = themed(look);
  const selecting = mode === "select";
  return (
    <div
      ref={ref}
      data-workbench
      data-mode={mode}
      className={cn(className, styles.stage, "min-h-0 min-w-0 flex-1 overflow-y-auto bg-background")}
      style={style}
      // Enter and Space arrive as clicks too, so the keyboard selects as well.
      onClickCapture={(event) => {
        if (!selecting) return;
        event.preventDefault();
        event.stopPropagation();
        onSelect(elementAt(event));
      }}
      onMouseDownCapture={(event) => {
        if (selecting) event.preventDefault();
      }}
    >
      {/* Built from checked numbers, names and #rrggbb only (sanitizeDesign). */}
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className={cn(theme.ground, "min-h-full")}>
        <div className="mx-auto w-full max-w-2xl px-4 pt-6 pb-10" aria-busy={today === null || undefined}>
          {today && <Specimen today={today} />}
        </div>
      </div>
    </div>
  );
}

/** data-zone and the order of things are what the selectors in elements.mjs go by. */
function Specimen({ today }: { today: string }) {
  // Only what was pressed is kept: the dates follow today, also past midnight.
  const [statuses, setStatuses] = useState<Record<string, Status>>({});
  const tasks = previewTasks(today).map((task) => ({ ...task, status: statuses[task.id] ?? task.status }));
  const [day, setDay] = useState<string | null>(null);
  const [project, setProject] = useState<string | null>("infra");
  const [priority, setPriority] = useState<Priority>("high");
  const [glitchId, setGlitchId] = useState<string | null>(null);

  const open = tasks.filter((task) => task.status !== "done");
  const onDay = (task: Task, key: string) => task.due === key || (key === today && isOverdue(task, today));
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index)).map((key) => ({
    day: key,
    tasks: open.filter((task) => onDay(task, key)),
  }));

  return (
    <div className="flex flex-col gap-5">
      <p className="text-4xl leading-none font-bold tracking-tight">Nightwire</p>
      <WeekStrip week={week} today={today} selected={day} onSelect={setDay} />
      <div data-zone="add" className="flex gap-2">
        <KitField aria-label="Text field" defaultValue="Patch the router fri !high #infra" autoComplete="off" />
        {/* Labelled on a phone too, unlike Nightwire's: its gap and text are there to edit. */}
        <KitButton>
          <PlusIcon aria-hidden />
          Add
        </KitButton>
      </div>
      <div data-zone="filter" className="min-w-0">
        <ProjectFilter projects={["infra", "security"]} selected={project} onSelect={setProject} />
      </div>
      <ul data-zone="tasks" className="flex flex-col gap-1.5">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            today={today}
            glitch={glitchId === task.id}
            onStatus={(changed, status) => {
              setGlitchId(status === "done" ? changed.id : null);
              setStatuses({ ...statuses, [changed.id]: status });
            }}
          />
        ))}
      </ul>
      <div data-zone="choice">
        <Choice legend="Priority" name="preview-priority" options={["high", "medium", "low"]} labels={PRIORITY_LABELS} value={priority} onChange={setPriority} />
      </div>
      <div data-zone="actions" className="flex flex-wrap gap-2">
        <KitButton>Save</KitButton>
        <KitButton tone="danger">Delete</KitButton>
        <KitButton tone="outline">Show all</KitButton>
        <KitButton disabled>Disabled</KitButton>
      </div>
    </div>
  );
}
