"use client";

import { useEffect, useImperativeHandle, useRef, useState, type FormEvent, type Ref } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { KitButton } from "@/components/nightwire/kit-button";
import { KitField } from "@/components/nightwire/kit-field";
import { PRIORITY_LABELS } from "@/components/nightwire/labels";
import { part } from "@/components/nightwire/part";
import type { Filter } from "@/components/nightwire/types.mjs";
import { cn } from "@/lib/utils";
import { parseLine } from "./parse.mjs";
import type { Choices, Found, Line } from "./parse.mjs";
import { ADDED_MS } from "./data";
import { TITLE_MAX, dayInSentence } from "./tasks.mjs";

export type QuickAddHandle = {
  /** puts focus in the field, with this line in it if one is given */
  start: (line?: string) => void;
};

type QuickAddProps = { ref: Ref<QuickAddHandle>; today: string; filter: Filter; onAdd: (line: Line) => void };

/** One line that becomes a task. What it understood shows underneath, and each part can be switched off. */
export function QuickAdd({ ref, today, filter, onAdd }: QuickAddProps) {
  const [text, setText] = useState("");
  const [choices, setChoices] = useState<Choices>({});
  const [added, setAdded] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    start: (example) => {
      if (example !== undefined) {
        setText(example);
        setChoices({});
      }
      input.current?.focus();
    },
  }), []);
  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(""), ADDED_MS);
    return () => window.clearTimeout(timer);
  }, [added]);

  const line = parseLine(text, today, choices, filter);
  const found = text.trim() ? line.found : [];
  const short = (item: Found) =>
    item.kind === "due" ? `Due ${dayInSentence(item.value, today)}` : item.kind === "priority" ? PRIORITY_LABELS[item.value] : `#${item.value}`;
  const label = (item: Found) => (item.kind === "priority" ? `${short(item)} priority` : short(item));

  // The last ones stay while the row closes, so it doesn't snap shut.
  const [kept, setKept] = useState<Found[]>([]);
  if (found.length > 0 && JSON.stringify(found) !== JSON.stringify(kept)) setKept(found);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!line.title) return;
    onAdd(line);
    setAdded(`Added “${line.title}”${line.due ? ` for ${dayInSentence(line.due, today)}` : ", no date"}${line.project ? ` in #${line.project}` : ""}`);
    setText("");
    setChoices({});
  };

  return (
    <form onSubmit={submit}>
      <div className="flex gap-2">
        <KitField
          ref={input}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            // A new line starts without the last one's choices.
            if (!event.target.value.trim()) setChoices({});
          }}
          maxLength={TITLE_MAX}
          aria-label="New task"
          aria-describedby="nightwire-add-hint"
          placeholder={filter.day ? `Add a task for ${dayInSentence(filter.day, today)}` : "Patch the router fri !high #infra"}
          autoComplete="off"
          enterKeyHint="done"
        />
        <KitButton type="submit" disabled={!line.title} className="[--pad:0.75rem] sm:[--pad:1.25rem]">
          <PlusIcon aria-hidden />
          <span className="sr-only sm:not-sr-only">Add</span>
        </KitButton>
      </div>
      <p id="nightwire-add-hint" className="sr-only">End with a day. Add !high or #project.</p>
      {/* One line that is always there from sm: up. A phone has no room for the hint, so it opens only to say what was added. */}
      <div
        aria-hidden
        className={cn(
          "grid text-sm transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none sm:grid-rows-[1fr]",
          added ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <p className={cn("min-h-0 truncate overflow-hidden leading-7", added ? "text-foreground" : "text-muted-foreground")}>
          {added || "End with a day. Add !high or #project."}
        </p>
      </div>
      <p role="status" className="sr-only">
        {found.length > 0 ? found.map((item) => (item.applied ? label(item) : `Suggestion: ${label(item)}`)).join(". ") : text ? "" : added}
      </p>
      <div
        inert={found.length === 0}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
          found.length > 0 ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        {/* Room for the chips' focus outlines, which this box clips. */}
        <div className="-mx-1 min-h-0 overflow-hidden px-1">
          <div role="group" aria-label="Understood from the line" className="flex flex-wrap gap-2 pt-2 pb-1">
            {kept.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={item.applied}
                aria-label={`${label(item)}${item.text ? `, from “${item.text}”` : ", from the filter"}`}
                onClick={() => {
                  setChoices({ ...choices, [item.key]: !item.applied });
                  input.current?.focus();
                }}
                {...part(
                  "chip",
                  "flex max-w-full items-center gap-2 text-sm transition-colors duration-200",
                  // Filled, so they don't pass for the filters below; an offer is only outlined.
                  item.applied
                    ? "[--fill:var(--muted)] [--line:var(--muted)] hover:[--line:var(--input)] active:[--line:var(--input)]"
                    : "text-muted-foreground [--fill:var(--surface)] [--line:var(--input)] hover:text-foreground hover:[--fill:var(--card)] active:text-foreground active:[--fill:var(--card)]",
                )}
              >
                {!item.applied && <PlusIcon aria-hidden className="size-3.5 shrink-0" />}
                <span className="truncate">{short(item)}{!item.applied && "?"}</span>
                {item.applied && <XIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}
