import { Undo2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Brings back the look a preset, Randomize or Reset replaced. Over the preview, so it is there with the phone's controls closed. */
export function LookUndo({ by, onUndo }: { by: string | null; onUndo: () => void }) {
  return (
    <div role="status" data-thumbnail-hide className="pointer-events-none absolute right-3 bottom-3 z-10">
      {by && (
        <Button variant="outline" className="pointer-events-auto h-11 bg-background px-4 shadow-lg" onClick={onUndo}>
          <Undo2Icon aria-hidden />
          Undo {by}
        </Button>
      )}
    </div>
  );
}
