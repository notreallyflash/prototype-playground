/** A day found at the end of a line: words `start` to `end` (exclusive). */
export type DayPhrase = {
  start: number;
  end: number;
  due: string;
  /** clear enough to apply; otherwise only offered */
  sure: boolean;
  /** the title needs these words, so they stay in it either way */
  keep: boolean;
};
export function findDay(line: string[], today: string): DayPhrase | null;
export function nextMonday(today: string): string;
