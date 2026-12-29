import Link from "next/link";
import { ArrowUpRightIcon, EyeIcon, HandIcon, MousePointer2Icon, Redo2Icon, Undo2Icon } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PickButton } from "./pick-button";

export type Mode = "select" | "try";
type Step = { label: string | null; run: () => void };

type ToolbarProps = {
  mode: Mode;
  onMode: (mode: Mode) => void;
  original: boolean;
  onOriginal: (original: boolean) => void;
  undo: Step;
  redo: Step;
  linked: boolean;
};

const MODES: { id: Mode; label: string; Icon: LucideIcon }[] = [
  { id: "select", label: "Select", Icon: MousePointer2Icon },
  { id: "try", label: "Try", Icon: HandIcon },
];
const toggle = "flex min-w-11 items-center justify-center gap-2 px-2.5 sm:px-3";

/** What pressing the preview does, a look at the original, and the way back. */
export function Toolbar({ mode, onMode, original, onOriginal, undo, redo, linked }: ToolbarProps) {
  return (
    <div role="toolbar" aria-label="Preview" data-thumbnail-hide className="flex shrink-0 items-center gap-1.5 border-b px-2 py-1.5">
      <div role="group" aria-label="Pressing the preview" className="flex gap-1.5">
        {MODES.map(({ id, label, Icon }) => (
          <PickButton key={id} selected={mode === id} onClick={() => onMode(id)} className={toggle}>
            <Icon aria-hidden className="size-4" />
            <Label>{label}</Label>
          </PickButton>
        ))}
      </div>
      <PickButton selected={original} onClick={() => onOriginal(!original)} className={toggle}>
        <EyeIcon aria-hidden className="size-4" />
        <Label>Original</Label>
      </PickButton>
      <div className="flex-1" />
      <StepButton name="Undo" step={undo} Icon={Undo2Icon} />
      <StepButton name="Redo" step={redo} Icon={Redo2Icon} />
      {linked && (
        <Link href="/prototypes/nightwire" className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm hover:bg-muted active:bg-muted">
          <Label>Open Nightwire</Label>
          <ArrowUpRightIcon aria-hidden className="size-4" />
        </Link>
      )}
    </div>
  );
}

function Label({ children }: { children: string }) {
  return <span className="sr-only sm:not-sr-only">{children}</span>;
}

function StepButton({ name, step, Icon }: { name: string; step: Step; Icon: LucideIcon }) {
  return (
    <Button variant="ghost" className="h-11 min-w-11 px-2.5" disabled={!step.label} aria-label={step.label ? `${name} ${step.label}` : name} title={step.label ? `${name} ${step.label}` : undefined} onClick={step.run}>
      <Icon aria-hidden />
      <Label>{name}</Label>
    </Button>
  );
}
