"use client";

import { useId, useState } from "react";
import type { ReactNode } from "react";
import { ChevronDownIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import type { Look, Range } from "@/components/nightwire/look.mjs";
import { themed } from "@/components/nightwire/use-look";
import { cn } from "@/lib/utils";
import { colourCss } from "./css.mjs";
import { TOKENS, snap } from "./design.mjs";
import { PickButton } from "./pick-button";
import type { Colour, TokenId } from "./types";

type RowProps = {
  label: string;
  /** set at the level being edited, so it can be taken back */
  set: boolean;
  /** why a change here doesn't show on the selected element */
  note: string | null;
  onClear: () => void;
};

export function PropertySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1 border-t pt-4">
      <h3 className="mb-1 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** Takes one property back to what it inherits. Its place is kept, so nothing moves. */
function ClearButton({ label, set, onClear }: Pick<RowProps, "label" | "set" | "onClear">) {
  return (
    <Button variant="ghost" size="icon" className={cn("size-11 shrink-0", !set && "invisible")} aria-label={`Reset ${label.toLowerCase()}`} title={`Reset ${label.toLowerCase()}`} onClick={onClear}>
      <RotateCcwIcon aria-hidden />
    </Button>
  );
}

const Note = ({ children }: { children: string | null }) => children && <p className="pb-1 text-xs text-muted-foreground">{children}</p>;

export function NumberRow({ label, set, note, onClear, value, range, onChange }: RowProps & { value: number; range: Range; onChange: (value: number) => void }) {
  const id = useId();
  // What is being typed; applied on Enter or on leaving, so "1" on the way to "16" isn't.
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft.trim() !== "" && Number.isFinite(Number(draft))) onChange(snap(Number(draft), range));
    setDraft(null);
  };
  return (
    <div>
      <div className="flex items-center gap-2">
        <span id={id} className={cn("w-20 shrink-0 text-sm leading-tight", !set && "text-muted-foreground")}>{label}</span>
        <Slider aria-labelledby={id} className="min-w-0 flex-1" value={[value]} {...range} onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)} />
        <input
          type="number"
          aria-label={`${label}, px`}
          {...range}
          step="any"
          value={draft ?? value}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
            const by = { ArrowUp: range.step, ArrowDown: -range.step }[event.key];
            if (!by) return;
            event.preventDefault();
            setDraft(null);
            onChange(snap((draft === null ? value : Number(draft) || 0) + by, range));
          }}
          className="annotation h-11 w-11 shrink-0 [appearance:textfield] rounded-lg border bg-transparent text-center [&::-webkit-inner-spin-button]:appearance-none"
        />
        <ClearButton label={label} set={set} onClear={onClear} />
      </div>
      <Note>{note}</Note>
    </div>
  );
}

export function ChoiceRow<T extends string | number | boolean>({ label, set, note, onClear, value, options, onChange }: RowProps & { value: T | undefined; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div>
      <div className="flex items-center gap-2 py-0.5">
        <div role="group" aria-label={label} className="grid flex-1 auto-cols-fr grid-flow-col gap-1.5">
          {options.map((option) => (
            <PickButton key={String(option.value)} selected={option.value === value} onClick={() => onChange(option.value)} className="px-0 text-center text-xs">{option.label}</PickButton>
          ))}
        </div>
        <ClearButton label={label} set={set} onClear={onClear} />
      </div>
      <Note>{note}</Note>
    </div>
  );
}

const TOKEN_IDS = Object.keys(TOKENS) as TokenId[];
const isHex = (colour: Colour | undefined) => colour?.startsWith("#") ?? false;

/** One of the design system's colours, which follows the look, or a fixed one. */
export function ColourRow({ label, set, note, onClear, value, look, onChange }: RowProps & { value: Colour | undefined; look: Look; onChange: (value: Colour) => void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const { className, style } = themed(look);
  const name = value === undefined ? "As shipped" : isHex(value) ? value : TOKENS[value as TokenId].label;
  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg text-left text-sm hover:bg-muted active:bg-muted"
        >
          <span className={cn("w-20 shrink-0", !set && "text-muted-foreground")}>{label}</span>
          {value && (
            <span className={cn(className, "contents")} style={style}>
              <span aria-hidden className="size-5 shrink-0 rounded border border-input" style={{ background: colourCss(value) }} />
            </span>
          )}
          <span className="min-w-0 flex-1 truncate">{name}</span>
          <ChevronDownIcon aria-hidden className={cn("size-4 shrink-0 transition-transform duration-300 ease-out motion-reduce:transition-none", open && "rotate-180")} />
        </button>
        <ClearButton label={label} set={set} onClear={onClear} />
      </div>
      <div id={id} inert={!open} className={cn("grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div className="min-h-0 overflow-hidden">
          {/* In Nightwire's theme, so the swatches are its colours; the selection stays Trail's. */}
          <div className={className} style={style}>
            <div role="group" aria-label={`${label} colour`} className="grid grid-cols-6 gap-0.5 p-1 [--signal:var(--tool)]">
              {TOKEN_IDS.map((token) => (
                <button
                  key={token}
                  type="button"
                  aria-label={TOKENS[token].label}
                  title={TOKENS[token].label}
                  aria-pressed={value === token}
                  onClick={() => onChange(token)}
                  className={cn("size-11 rounded-lg border border-input", value === token && "outline-2 outline-offset-1 outline-signal")}
                  style={{ background: TOKENS[token].css }}
                />
              ))}
              <input
                type="color"
                aria-label={`Fixed ${label.toLowerCase()} colour`}
                title="A fixed colour"
                value={isHex(value) ? value : `#${"80".repeat(3)}`}
                onChange={(event) => onChange(event.target.value as Colour)}
                className={cn("size-11 rounded-lg border border-input bg-transparent p-1", isHex(value) && "outline-2 outline-offset-1 outline-signal")}
              />
            </div>
          </div>
        </div>
      </div>
      <Note>{note}</Note>
    </div>
  );
}
