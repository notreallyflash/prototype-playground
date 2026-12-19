import type { Prototype } from "@/lib/prototypes";

export type GalleryFilter = {
  query: string;
  tag: string | null;
  showHidden: boolean;
};

/** Pure filtering so it can be tested without React. Input is pre-sorted. */
export function filterPrototypes(
  prototypes: Prototype[],
  { query, tag, showHidden }: GalleryFilter,
): Prototype[] {
  const q = query.trim().toLowerCase();
  return prototypes.filter((p) => {
    if (p.hidden && !showHidden) return false;
    if (tag && !p.tags.includes(tag)) return false;
    if (!q) return true;
    return [p.title, p.description, ...p.tags].some((text) =>
      text.toLowerCase().includes(q),
    );
  });
}

export function collectTags(prototypes: Prototype[]): string[] {
  return [...new Set(prototypes.flatMap((p) => p.tags))].sort();
}
