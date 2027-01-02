"use client";

import { useState, type KeyboardEvent } from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { nudgeSize, parseNumber, parseWhole, refine } from "./easing.mjs";
import type { Range } from "./types";

type NumberFieldProps = {
  label: string;
  value: number;
  range: Range;
  /** Fewest decimals shown. */
  decimals?: number;
  onChange: (value: number) => void;
};

const stepClass =
  "flex size-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted active:text-foreground disabled:pointer-events-none disabled:text-border";

/**
 * An exact value: type it, or nudge it with the buttons or the arrow keys
 * (Shift for ten times more, Alt for ten times less). A valid number applies
 * while typing; anything else is put right on leaving the field. In a field of
 * whole numbers, text that isn't one brings back the value from before typing:
 * "1,2000" was "1,200" for a moment.
 */
export function NumberField({ label, value, range, decimals = 0, onChange }: NumberFieldProps) {
  // What is being typed, while it differs from the value, and the value before it.
  const [draft, setDraft] = useState<{ text: string; before: number } | null>(null);
  const whole = range.precision === 1;
  const parse = whole ? parseWhole : parseNumber;
  const shown = value.toFixed(Math.max(decimals, String(value).split(".")[1]?.length ?? 0));

  const nudge = (by: number) => {
    setDraft(null);
    onChange(refine(value + by, range));
  };
  const type = (text: string) => {
    setDraft({ text, before: draft ? draft.before : value });
    const typed = parse(text);
    if (typed !== null && typed >= range.min && typed <= range.max) onChange(refine(typed, range));
  };
  const commit = () => {
    if (draft === null) return;
    const typed = parse(draft.text);
    if (typed !== null) onChange(refine(typed, range));
    else if (whole) onChange(draft.before);
    setDraft(null);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") commit();
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    nudge(nudgeSize(range, event) * (event.key === "ArrowUp" ? 1 : -1));
  };

  const button = nudgeSize(range, { shiftKey: false, altKey: false });
  return (
    <div className="flex h-11 shrink-0 items-center rounded-lg border bg-card">
      <button type="button" aria-label={`Decrease ${label}`} disabled={value <= range.min} onClick={() => nudge(-button)} className={`${stepClass} rounded-l-lg`}>
        <MinusIcon className="size-3.5" />
      </button>
      <input
        // 16px below lg: Safari zooms the page in on anything smaller.
        // Phone number pads have no minus sign, which y needs.
        inputMode={range.min < 0 ? "text" : "decimal"}
        autoComplete="off"
        role="spinbutton"
        aria-label={`${label} value`}
        aria-valuenow={value}
        aria-valuemin={range.min}
        aria-valuemax={range.max}
        value={draft?.text ?? shown}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => type(event.currentTarget.value)}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className="annotation h-11 w-12 bg-transparent text-center text-base lg:text-xs"
      />
      <button type="button" aria-label={`Increase ${label}`} disabled={value >= range.max} onClick={() => nudge(button)} className={`${stepClass} rounded-r-lg`}>
        <PlusIcon className="size-3.5" />
      </button>
    </div>
  );
}
