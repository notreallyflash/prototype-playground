import { Button } from "./button";
import { Dialog } from "./dialog";

/** Asks before the visitor's own bookings and cancellations go. */
export function ResetDialog({ onClose, onReset }: { onClose: () => void; onReset: () => void }) {
  return (
    <Dialog title="Reset the demo?" onClose={onClose}>
      <p className="text-muted-foreground">Bookings you made are removed, and ones you cancelled come back.</p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button onClick={onClose} data-autofocus>
          Keep my changes
        </Button>
        <Button variant="danger" onClick={onReset}>
          Reset demo
        </Button>
      </div>
    </Dialog>
  );
}
