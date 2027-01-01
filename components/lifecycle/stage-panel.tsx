import { STAGES, STAGE_MEANING, stageIndex, type Stage } from "@/lib/lifecycle.mjs";
import { cn } from "@/lib/utils";

/**
 * A prototype's stage at the top of its record: the five stages in order,
 * this one marked, and what it means, in the lifecycle's own words. It says
 * where the prototype is, never that it is approved for anything. Without a
 * stage it says so; it never guesses one.
 */
export function StagePanel({ stage }: { stage: Stage | null }) {
  const at = stageIndex(stage);
  return (
    <section aria-labelledby="record-stage" data-record-stage={stage ?? ""} className="mt-8 rounded-2xl border bg-card p-4 sm:p-5">
      {/* Not a heading: the record's own "Stage" section, below, is the one in the outline. */}
      <p id="record-stage" className="annotation text-muted-foreground">
        Where it stands
      </p>
      <ol className="mt-3 grid gap-2 sm:grid-cols-5">
        {STAGES.map((name, i) => (
          <li
            key={name}
            aria-current={i === at ? "step" : undefined}
            className={cn(
              "flex items-baseline gap-3 rounded-xl border px-3 py-2 text-sm leading-tight sm:min-h-[4.5rem] sm:flex-col sm:justify-between sm:gap-2 sm:py-2.5",
              i === at ? "border-foreground bg-foreground font-medium text-background" : i < at ? "border-foreground/40 text-foreground" : "border-dashed text-muted-foreground",
            )}
          >
            <span className="annotation">{String(i + 1).padStart(2, "0")}</span>
            <span>
              {name}
              {i === at && <span className="sr-only"> (this prototype&apos;s stage)</span>}
            </span>
          </li>
        ))}
      </ol>
      {stage ? (
        <p className="mt-4 leading-relaxed text-pretty">
          <span className="font-medium">{stage}.</span> <span className="text-muted-foreground">{STAGE_MEANING[stage]}</span>
        </p>
      ) : (
        <p className="mt-4 leading-relaxed text-pretty text-muted-foreground">This prototype&apos;s record does not state a stage.</p>
      )}
      <p className="mt-3 border-t border-dashed pt-3 text-sm leading-relaxed text-pretty text-muted-foreground">
        A stage is written in the record by hand. Moving a prototype on, or stopping it, is the owner&apos;s decision: nothing in Trail changes a stage, and a finished review does not.
      </p>
    </section>
  );
}
