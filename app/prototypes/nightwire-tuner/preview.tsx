"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRightIcon, PlusIcon } from "lucide-react";
import { Choice } from "@/components/nightwire/choice";
import { addDays, isOverdue } from "@/components/nightwire/dates.mjs";
import { PRIORITY_LABELS } from "@/components/nightwire/labels";
import type { Look } from "@/components/nightwire/look.mjs";
import { ProjectFilter } from "@/components/nightwire/project-filter";
import { TaskRow } from "@/components/nightwire/task-row";
import theme from "@/components/nightwire/theme.module.css";
import type { Priority, Task } from "@/components/nightwire/types.mjs";
import { themed } from "@/components/nightwire/use-look";
import { useToday } from "@/components/nightwire/use-today";
import { WeekStrip } from "@/components/nightwire/week-strip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { previewTasks } from "./data";

/** Nightwire's own components in the current look. Everything responds, nothing is saved. */
export function Preview({ look, linked }: { look: Look; linked: boolean }) {
  const today = useToday();
  const { className, style } = themed(look);
  return (
    <div className={cn(className, "min-h-0 flex-1 overflow-y-auto bg-background")} style={style}>
      <div className={cn(theme.ground, "min-h-full")}>
        <div className="mx-auto w-full max-w-2xl px-4 pt-6 pb-10" aria-busy={today === null || undefined}>
          {today && <Specimen today={today} linked={linked} />}
        </div>
      </div>
    </div>
  );
}

function Specimen({ today, linked }: { today: string; linked: boolean }) {
  const [tasks, setTasks] = useState(() => previewTasks(today));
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
      <div className="flex min-h-11 items-center justify-between gap-4">
        <p className="text-4xl leading-none font-bold tracking-tight">Nightwire</p>
        {linked && (
          <Link
            href="/prototypes/nightwire"
            className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm underline-offset-4 hover:underline active:underline"
          >
            <span className="sr-only sm:not-sr-only">Open Nightwire</span>
            <ArrowUpRightIcon aria-hidden className="size-4" />
          </Link>
        )}
      </div>
      <WeekStrip week={week} today={today} selected={day} onSelect={setDay} />
      <div className="flex gap-2">
        <Input aria-label="Text field" placeholder="Patch the router fri !high #infra" autoComplete="off" className="h-12 px-3 md:text-base" />
        <Button className="h-12 min-w-12 gap-2 px-3 text-base font-bold sm:px-5">
          <PlusIcon aria-hidden />
          <span className="sr-only sm:not-sr-only">Add</span>
        </Button>
      </div>
      <ProjectFilter projects={["infra", "security"]} selected={project} onSelect={setProject} />
      <ul className="flex flex-col gap-1.5">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            today={today}
            glitch={glitchId === task.id}
            onStatus={(changed, status) => {
              setGlitchId(status === "done" ? changed.id : null);
              setTasks(tasks.map((other) => (other.id === changed.id ? { ...other, status } : other)));
            }}
          />
        ))}
      </ul>
      <Choice legend="Priority" name="preview-priority" options={["high", "medium", "low"]} labels={PRIORITY_LABELS} value={priority} onChange={setPriority} />
      <div className="flex flex-wrap gap-2">
        <Button className="h-12 px-6 text-base font-bold">Save</Button>
        <Button variant="destructive" className="h-12 px-5 text-base">Delete</Button>
        <Button variant="outline" className="h-12 px-5 text-base">Show all</Button>
        <Button disabled className="h-12 px-5 text-base">Disabled</Button>
      </div>
    </div>
  );
}
