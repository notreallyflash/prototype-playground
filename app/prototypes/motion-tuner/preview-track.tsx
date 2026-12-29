import { cn } from "@/lib/utils";
import type { PreviewPlayer } from "./preview-player";

type PreviewTrackProps = {
  name: string;
  /** Null when nothing is compared. */
  comparedName: string | null;
  player: PreviewPlayer;
};

/** The moving object, and below it the compared one on the same clock. */
export function PreviewTrack({ name, comparedName, player }: PreviewTrackProps) {
  return (
    <div className="w-full shrink-0 rounded-2xl bg-muted px-[12%] py-2">
      <Lane name={name} attach={player.attachObject} />
      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-out-quart motion-reduce:transition-none",
          comparedName === null ? "grid-rows-[0fr]" : "grid-rows-[1fr]",
        )}
      >
        {/* Clips only downwards: an overshooting object passes the sides. */}
        <div className="min-h-0 [clip-path:inset(0_-100vw)]">
          {comparedName !== null && <Lane compared name={comparedName} attach={player.attachCompared} />}
        </div>
      </div>
    </div>
  );
}

function Lane({ name, compared, attach }: { name: string; compared?: boolean; attach: PreviewPlayer["attachObject"] }) {
  return (
    <div className={cn("relative h-12", compared && "mt-1")}>
      {/* Start and end; an overshooting curve passes them. */}
      <div aria-hidden className="absolute inset-0 border-x border-dashed border-muted-foreground/50" />
      <span className="annotation absolute inset-0 flex items-center justify-center text-muted-foreground">{name}</span>
      <div className="@container absolute inset-0">
        <div
          ref={attach}
          data-preview={compared ? "compared" : "current"}
          className={cn("size-12 rounded-xl", compared ? "border-2 border-dashed border-muted-foreground bg-muted" : "bg-primary")}
        />
      </div>
    </div>
  );
}
