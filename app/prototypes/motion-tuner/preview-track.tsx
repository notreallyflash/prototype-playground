import { cn } from "@/lib/utils";
import type { PreviewPlayer } from "./preview-player";

type PreviewTrackProps = {
  name: string;
  /** Null when nothing is compared. */
  comparedName: string | null;
  player: PreviewPlayer;
  className?: string;
};

/**
 * The moving object and the compared one, on the same clock. The compared
 * one has its own lane below; on a short stage it shares the first lane, so
 * comparing takes nothing from the graph.
 */
export function PreviewTrack({ name, comparedName, player, className }: PreviewTrackProps) {
  return (
    // A press runs it again: a shortcut for the pointer, as Replay is for everyone.
    <div
      onClick={() => player.replay()}
      className={cn("cursor-pointer rounded-2xl bg-muted py-2 transition-colors duration-200 ease-out-quart hover:bg-border/70 active:bg-border motion-reduce:transition-none [@container_stage_(height<30rem)]:py-1", className)}
    >
      <div className="relative mx-[12%]">
        <Lane name={name} attach={player.attachObject} />
        <div
          className={cn(
            "grid transition-[grid-template-rows] duration-300 ease-out-quart motion-reduce:transition-none",
            "[@container_stage_(height<30rem)]:absolute [@container_stage_(height<30rem)]:inset-x-0 [@container_stage_(height<30rem)]:top-0",
            comparedName === null ? "grid-rows-[0fr]" : "grid-rows-[1fr]",
          )}
        >
          {/* Clips only downwards: an overshooting object passes the sides. */}
          <div className="min-h-0 [clip-path:inset(0_-100vw)]">
            {comparedName !== null && <Lane compared name={comparedName} attach={player.attachCompared} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function Lane({ name, compared, attach }: { name: string; compared?: boolean; attach: PreviewPlayer["attachObject"] }) {
  return (
    <div className={cn("relative h-12", compared && "mt-1 [@container_stage_(height<30rem)]:mt-0")}>
      {/* Start and end; an overshooting curve passes them. */}
      <div aria-hidden className="absolute inset-0 border-x border-dashed border-muted-foreground/50" />
      <span
        className={cn(
          "annotation absolute inset-0 flex items-center justify-center text-muted-foreground",
          compared && "[@container_stage_(height<30rem)]:sr-only",
        )}
      >
        {name}
      </span>
      <div className="@container absolute inset-0">
        <div
          ref={attach}
          data-preview={compared ? "compared" : "current"}
          className={cn("size-12 rounded-xl", compared ? "border-2 border-dashed border-muted-foreground" : "bg-primary")}
        />
      </div>
    </div>
  );
}
