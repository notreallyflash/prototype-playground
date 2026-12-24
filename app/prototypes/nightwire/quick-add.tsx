"use client";

import { useState, type FormEvent } from "react";
import { PlusIcon } from "lucide-react";
import { KitButton } from "@/components/nightwire/kit-button";
import { KitField } from "@/components/nightwire/kit-field";
import { PRIORITY_LABELS } from "@/components/nightwire/labels";
import { dueLabel } from "@/components/nightwire/dates.mjs";
import { parseDraft } from "./parse.mjs";
import { TITLE_MAX } from "./tasks.mjs";
import type { Draft } from "@/components/nightwire/types.mjs";

/** One line that becomes a task. What it understood shows underneath while typing. */
export function QuickAdd({ today, onAdd }: { today: string; onAdd: (draft: Draft) => void }) {
  const [text, setText] = useState("");
  const draft = parseDraft(text, today);
  const understood = [
    draft.due && `Due ${dueLabel(draft.due, today).replace(/^To/, "to")}`,
    draft.priority && `${PRIORITY_LABELS[draft.priority]} priority`,
    draft.project && `#${draft.project}`,
  ].filter(Boolean);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.title) return;
    onAdd(draft);
    setText("");
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <KitField
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={TITLE_MAX}
          aria-label="New task"
          aria-describedby="nightwire-add-hint"
          placeholder="Patch the router fri !high #infra"
          autoComplete="off"
          enterKeyHint="done"
        />
        <KitButton type="submit" disabled={!draft.title} className="[--pad:0.75rem] sm:[--pad:1.25rem]">
          <PlusIcon aria-hidden />
          <span className="sr-only sm:not-sr-only">Add</span>
        </KitButton>
      </div>
      <p id="nightwire-add-hint" className="annotation min-h-4 truncate text-muted-foreground">
        {understood.length > 0 ? <span className="text-foreground">{understood.join(" · ")}</span> : "End with a day. Add !high or #project."}
      </p>
    </form>
  );
}
