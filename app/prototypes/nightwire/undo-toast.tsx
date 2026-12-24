import { Button } from "@/components/ui/button";

/** Says what just happened and offers to take it back. The live region stays mounted so it is announced. */
export function UndoToast({ message, onUndo }: { message: string | null; onUndo: () => void }) {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {message !== null && (
        <div
          style={{ viewTransitionName: "nightwire-toast" }}
          className="pointer-events-auto flex max-w-full items-center gap-2 rounded-lg border border-input bg-card py-1 pr-1 pl-4 shadow-lg transition duration-200 ease-out-quart motion-reduce:transition-none starting:translate-y-2 starting:opacity-0"
        >
          <span className="min-w-0 truncate text-sm">{message}</span>
          <Button variant="ghost" className="h-11 px-4 font-bold" onClick={onUndo}>Undo</Button>
        </div>
      )}
    </div>
  );
}
