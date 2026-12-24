"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Choice } from "@/components/nightwire/choice";
import { PRIORITY_LABELS, STATUS_LABELS } from "@/components/nightwire/labels";
import { isDay } from "@/components/nightwire/dates.mjs";
import { normalizeProject } from "./parse.mjs";
import { PRIORITIES, STATUSES, TITLE_MAX } from "./tasks.mjs";
import type { Task } from "@/components/nightwire/types.mjs";

type TaskFormProps = { task: Task; projects: string[]; onSave: (task: Task) => void; onDelete: () => void };

export function TaskForm({ task, projects, onSave, onDelete }: TaskFormProps) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [due, setDue] = useState(task.due ?? "");
  const [project, setProject] = useState(task.project ?? "");
  const [priority, setPriority] = useState(task.priority);
  const [status, setStatus] = useState(task.status);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    onSave({
      ...task,
      title: title.trim(),
      notes: notes.trim(),
      due: isDay(due) ? due : null,
      project: normalizeProject(project),
      priority,
      status,
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="nightwire-title" className="font-bold">Title</Label>
        <Input
          id="nightwire-title"
          value={title}
          maxLength={TITLE_MAX}
          onChange={(event) => setTitle(event.target.value)}
          aria-invalid={!title.trim() || undefined}
          aria-describedby={title.trim() ? undefined : "nightwire-title-error"}
          className="h-11 px-3"
        />
        {!title.trim() && <p id="nightwire-title-error" className="text-sm text-destructive">Give the task a title to save it.</p>}
      </div>
      <Choice legend="Status" name="nightwire-status" options={STATUSES} labels={STATUS_LABELS} value={status} onChange={setStatus} />
      <Choice legend="Priority" name="nightwire-priority" options={PRIORITIES} labels={PRIORITY_LABELS} value={priority} onChange={setPriority} />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="nightwire-due" className="font-bold">Due</Label>
          <Input id="nightwire-due" type="date" value={due} onChange={(event) => setDue(event.target.value)} className="h-11 px-3" />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="nightwire-project" className="font-bold">Project</Label>
          <Input
            id="nightwire-project"
            value={project}
            maxLength={25}
            list="nightwire-projects"
            autoCapitalize="none"
            autoComplete="off"
            onChange={(event) => setProject(event.target.value)}
            className="h-11 px-3"
          />
          <datalist id="nightwire-projects">
            {projects.map((name) => <option key={name} value={name} />)}
          </datalist>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="nightwire-notes" className="font-bold">Notes</Label>
        <textarea
          id="nightwire-notes"
          rows={4}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="field-sizing-content max-h-60 min-h-24 w-full rounded-lg border border-input bg-card px-3 py-2 text-base transition-colors hover:border-foreground focus-visible:border-signal md:text-sm"
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={!title.trim()} className="h-12 flex-1 text-base font-bold">Save</Button>
        <Button variant="destructive" className="h-12 px-5 text-base" onClick={onDelete}>Delete</Button>
      </div>
    </form>
  );
}
