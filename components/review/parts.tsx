import type { ReactNode } from "react";
import { BanIcon, CheckIcon, CircleIcon, MinusIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { SEVERITIES, STATUSES } from "./session";
import type { Finding, TaskStatus } from "./types";

export const PANEL = "rounded-2xl border bg-card p-4 sm:p-6";
export const BUTTON = "h-11 px-4";
export const FIELD =
  "w-full rounded-lg border border-input bg-card px-3 py-2 text-base transition-colors placeholder:text-muted-foreground hover:border-[color-mix(in_oklch,var(--foreground)_35%,var(--border))] focus-visible:border-signal aria-invalid:border-destructive md:text-sm";

const STATUS_ICONS = { todo: CircleIcon, done: CheckIcon, blocked: BanIcon, na: MinusIcon } as const;

/** A status is a shape and a word, never a colour alone. */
export function StatusMark({ status, className }: { status: TaskStatus; className?: string }) {
  const Icon = STATUS_ICONS[status];
  return <Icon aria-hidden className={cn("size-4 shrink-0", status === "todo" && "text-muted-foreground", className)} />;
}

export const statusLabel = (status: TaskStatus) => STATUSES.find((s) => s.id === status)?.label ?? "";

/** Severity as its word beside four bars, so it reads without colour. Observations have none. */
export function SeverityTag({ finding }: { finding: Pick<Finding, "kind" | "severity"> }) {
  const severity = SEVERITIES.find((s) => s.id === finding.severity);
  if (finding.kind === "observation" || !severity) return <span className="annotation text-muted-foreground">Observation</span>;
  return (
    <span className="annotation inline-flex items-center gap-2 text-foreground">
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3, 4].map((bar) => (
          <span key={bar} className={cn("w-1 rounded-full", bar <= severity.rank ? "bg-foreground" : "bg-border")} style={{ height: `${0.25 + bar * 0.125}rem` }} />
        ))}
      </span>
      <span>
        Issue<span aria-hidden> · </span>
        <span className="sr-only">, severity </span>
        {severity.label}
      </span>
    </span>
  );
}

/**
 * One choice among a few, as real radio buttons: Tab reaches the group and
 * the arrow keys move within it. The chosen one has Trail's double signal
 * border; the focus outline is drawn on the label, because the input is hidden.
 */
export function Choices<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  showLegend = false,
  mark,
}: {
  legend: string;
  name: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  showLegend?: boolean;
  mark?: (id: T) => ReactNode;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={showLegend ? "mb-1.5 text-sm font-medium" : "sr-only"}>{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label
            key={option.id}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm transition-colors duration-200 ease-out-quart hover:bg-muted active:bg-muted has-[:checked]:border-signal has-[:checked]:font-medium has-[:checked]:shadow-[inset_0_0_0_1px_var(--signal)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal motion-reduce:transition-none"
          >
            <input type="radio" className="sr-only" name={name} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)} />
            {mark?.(option.id)}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Something added to the page opens its height; nothing pops in and pushes the page. */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid grid-rows-[1fr] transition-[grid-template-rows] duration-200 ease-out-quart motion-reduce:transition-none starting:grid-rows-[0fr]", className)}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

/** Said on every screen that shows findings: what they are, and what they are not. */
export function HumanNote({ className }: { className?: string }) {
  return (
    <p className={cn("text-sm leading-relaxed text-pretty text-muted-foreground", className)}>
      Findings are what a reviewer saw and wrote down. Trail does not check them, and they are not verified defects.
    </p>
  );
}

/**
 * Asks before something is deleted for good. Focus goes to the button that
 * keeps it, so a second Enter never deletes, and `data-confirm` lets a
 * check find it.
 */
export function Confirm({ question, keep = "Keep", confirm, onKeep, onConfirm }: { question: ReactNode; keep?: string; confirm: string; onKeep: () => void; onConfirm: () => void }) {
  return (
    <Reveal>
      <div data-confirm className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed pt-3">
        <p className="mr-auto min-w-0 basis-full text-sm text-pretty sm:basis-auto">{question}</p>
        <button
          type="button"
          autoFocus
          onClick={onKeep}
          className="inline-flex h-11 items-center rounded-lg border px-4 text-sm font-medium transition-colors hover:bg-muted active:bg-muted"
        >
          {keep}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="inline-flex h-11 items-center rounded-lg bg-destructive/10 px-4 text-sm font-medium text-destructive transition-colors hover:bg-destructive/20 active:bg-destructive/20"
        >
          {confirm}
        </button>
      </div>
    </Reveal>
  );
}
