/**
 * A prototype's permanent entry number, "№ 001" (D-19). Private: only
 * rendered from data the signed-in gallery reads, never on public pages.
 * Screen readers hear "Entry 1", not "numero zero zero one".
 */
export function EntryNumber({ entry, className, id }: { entry: number; className?: string; id?: string }) {
  return (
    <span id={id} className={className} data-entry-number>
      <span className="sr-only">Entry {entry}</span>
      <span aria-hidden="true" className="whitespace-nowrap">
        <span className="text-signal">№</span> {String(entry).padStart(3, "0")}
      </span>
    </span>
  );
}
