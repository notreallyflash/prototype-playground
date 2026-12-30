import { ColumnsIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { STACKED } from "./stacked";

type IntroProps = {
  comparing: boolean;
  onCompare: () => void;
  className?: string;
};

/** What this is, in two lines, and the question it answers: is it better than the default? */
export function Intro({ comparing, onCompare, className }: IntroProps) {
  return (
    <div className={cn("w-full max-w-6xl shrink-0 items-center justify-between gap-3", className)}>
      <div className="min-w-0">
        <p className="font-display text-lg leading-tight font-[650] sm:text-xl">Tune how things move</p>
        <p className="mt-0.5 text-xs text-pretty text-muted-foreground sm:text-sm">
          Easing is how a movement speeds up and slows down: the difference between smooth and abrupt.
        </p>
      </div>
      <Button variant="outline" className={cn(STACKED, "shrink-0 px-1.5 sm:px-3.5")} onClick={onCompare}>
        {comparing ? <XIcon /> : <ColumnsIcon />}
        <span>
          {comparing ? "Stop" : "Compare"}
          <span className="sr-only sm:not-sr-only">{comparing ? " comparing" : " with the default"}</span>
        </span>
      </Button>
    </div>
  );
}
