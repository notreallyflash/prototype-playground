"use client";

import type { FormEvent } from "react";
import { KitButton } from "@/components/nightwire/kit-button";
import { KitField } from "@/components/nightwire/kit-field";
import { Label } from "@/components/ui/label";
import { Choice } from "@/components/nightwire/choice";
import { PRIORITY_LABELS, STATUS_LABELS } from "@/components/nightwire/labels";
import type { TaskDraft } from "./changes.mjs";
import { PRIORITIES, STATUSES, TITLE_MAX } from "./tasks.mjs";

type TaskFormProps = {
  draft: TaskDraft;
  projects: string[];
  onChange: (fields: Partial<TaskDraft>) => void;
  onSave: () => void;
  onDelete: () => void;
};

/** The fields only: the board holds what was typed, so closing can ask about it. */
export function TaskForm({ draft, projects, onChange, onSave, onDelete }: TaskFormProps) {
  const { title, notes, due, project, priority, status } = draft;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (title.trim()) onSave();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="nightwire-title" className="font-bold">Title</Label>
        <KitField
          id="nightwire-title"
          value={title}
          maxLength={TITLE_MAX}
          onChange={(event) => onChange({ title: event.target.value })}
          aria-invalid={!title.trim() || undefined}
          aria-describedby={title.trim() ? undefined : "nightwire-title-error"}
        />
        {!title.trim() && <p id="nightwire-title-error" className="text-sm text-destructive">Give the task a title to save it.</p>}
      </div>
      <Choice legend="Status" name="nightwire-status" options={STATUSES} labels={STATUS_LABELS} value={status} onChange={(next) => onChange({ status: next })} />
      <Choice legend="Priority" name="nightwire-priority" options={PRIORITIES} labels={PRIORITY_LABELS} value={priority} onChange={(next) => onChange({ priority: next })} />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="nightwire-due" className="font-bold">Due</Label>
          <KitField id="nightwire-due" type="date" value={due} onChange={(event) => onChange({ due: event.target.value })} />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="nightwire-project" className="font-bold">Project</Label>
          <KitField
            id="nightwire-project"
            value={project}
            maxLength={25}
            list="nightwire-projects"
            autoCapitalize="none"
            autoComplete="off"
            onChange={(event) => onChange({ project: event.target.value })}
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
          onChange={(event) => onChange({ notes: event.target.value })}
          className="field-sizing-content max-h-60 min-h-24 w-full rounded-lg border border-input bg-card px-3 py-2 text-base transition-colors hover:border-foreground focus-visible:border-signal md:text-sm"
        />
      </div>
      <div className="flex gap-2">
        <KitButton type="submit" disabled={!title.trim()} className="flex-1">Save</KitButton>
        <KitButton tone="danger" onClick={onDelete}>Delete</KitButton>
      </div>
    </form>
  );
}
