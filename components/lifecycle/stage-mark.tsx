import { STAGES, stageIndex, type Stage } from "@/lib/lifecycle.mjs";
import { cn } from "@/lib/utils";

/**
 * A stage on a card: five small steps, filled this far, and the stage's name.
 * The steps are decoration; the words say which stage it is. One drawing for
 * prototypes and projects, so the two kinds of card read alike. A status that
 * is not a stage (a paused project) shows its word and no step filled, which
 * is why a project's card calls it a status.
 */
export function StageMark({ stage, label = "Stage", className }: { stage: Stage | (string & {}); label?: "Stage" | "Status"; className?: string }) {
  const at = stageIndex(stage);
  return (
    <span data-stage={stage} className={cn("flex shrink-0 items-center gap-2 text-foreground", className)}>
      <span aria-hidden className="flex gap-1">
        {STAGES.map((name, index) => (
          <span key={name} className={cn("h-1.5 w-3 rounded-full", index <= at ? "bg-foreground" : "bg-border")} />
        ))}
      </span>
      <span>
        <span className="sr-only">{label}: </span>
        {stage}
      </span>
    </span>
  );
}
