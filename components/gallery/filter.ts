import type { Prototype } from "@/lib/prototypes";

export type GalleryFilter = {
  query: string;
  tag: string | null;
  showHidden: boolean;
};

/** "1", "001", "№ 1", "no. 1" or "#1": a search for an entry number. */
const ENTRY_QUERY = /^(?:№|no\.?|#)?\s*0*(\d+)$/i;

/** "Meeting-room" and "meeting room" are the same search. */
const plain = (text: string) => text.toLowerCase().replaceAll("-", " ");

/** Pure filtering so it can be tested without React. Input is pre-sorted. */
export function filterPrototypes<T extends Prototype & { entry?: number | null }>(
  prototypes: T[],
  { query, tag, showHidden }: GalleryFilter,
): T[] {
  const q = plain(query.trim());
  const entry = ENTRY_QUERY.exec(q)?.[1];
  return prototypes.filter((p) => {
    if (p.hidden && !showHidden) return false;
    if (tag && !p.tags.includes(tag)) return false;
    if (!q) return true;
    if (entry !== undefined && p.entry === Number(entry)) return true;
    return [p.title, p.description, ...p.tags].some((text) =>
      plain(text).includes(q),
    );
  });
}

export function collectTags(prototypes: Prototype[]): string[] {
  return [...new Set(prototypes.flatMap((p) => p.tags))].sort();
}
