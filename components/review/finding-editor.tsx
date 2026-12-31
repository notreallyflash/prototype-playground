"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BUTTON, Choices, FIELD, Reveal } from "./parts";
import { KINDS, SEVERITIES, TEXT_MAX } from "./session";
import type { Finding, FindingKind, Severity } from "./types";

export type Draft = { kind: FindingKind; severity: Severity; text: string };

/**
 * Writes or changes one finding: what kind it is, how serious if it is an
 * issue, and what was seen. Nothing is saved until Save, and an empty note is
 * refused with a message at the field.
 */
export function FindingEditor({ finding, onSave, onCancel }: { finding: Finding | null; onSave: (draft: Draft) => void; onCancel: () => void }) {
  const id = useId();
  const [kind, setKind] = useState<FindingKind>(finding?.kind ?? "observation");
  const [severity, setSeverity] = useState<Severity>(finding?.severity ?? "medium");
  const [text, setText] = useState(finding?.text ?? "");
  const [error, setError] = useState("");
  const meaning = SEVERITIES.find((s) => s.id === severity)?.meaning;

  return (
    <Reveal>
      <form
        noValidate
        className="mt-3 flex flex-col gap-4 rounded-xl border border-dashed p-3 sm:p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) {
            setError("Write what you saw before saving.");
            document.getElementById(`${id}-text`)?.focus();
            return;
          }
          onSave({ kind, severity, text: text.trim() });
        }}
      >
        <Choices legend="Kind" showLegend name={`${id}-kind`} options={KINDS} value={kind} onChange={setKind} />
        {kind === "issue" && (
          <Reveal>
            <Choices legend="Severity" showLegend name={`${id}-severity`} options={SEVERITIES} value={severity} onChange={setSeverity} />
            <p className="mt-1.5 text-sm text-muted-foreground">
              {meaning} Severity is your judgement of the effect on the task.
            </p>
          </Reveal>
        )}
        <div>
          <label htmlFor={`${id}-text`} className="mb-1.5 block text-sm font-medium">
            What you saw
          </label>
          <textarea
            id={`${id}-text`}
            autoFocus
            rows={3}
            maxLength={TEXT_MAX}
            value={text}
            aria-invalid={error ? true : undefined}
            aria-describedby={cn(error && `${id}-error`, `${id}-hint`)}
            onChange={(event) => {
              setText(event.target.value);
              if (error) setError("");
            }}
            className={cn(FIELD, "min-h-24 resize-y")}
          />
          {error && (
            <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted-foreground">
            Don&apos;t put passwords or personal details here. It is kept in this browser as you write it.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className={BUTTON}>
            {finding ? "Save changes" : "Save finding"}
          </Button>
          <Button type="button" variant="outline" className={BUTTON} onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Reveal>
  );
}
