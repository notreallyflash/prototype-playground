import { markMatches } from "./search.mjs";

/** Text with the searched words marked. */
export function Marked({ text, terms }: { text: string; terms: readonly string[] }) {
  return markMatches(text, terms).map((piece, index) =>
    piece.hit ? (
      <mark key={index} className="bg-primary text-primary-foreground forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]">{piece.text}</mark>
    ) : (
      piece.text
    ),
  );
}
