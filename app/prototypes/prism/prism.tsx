"use client";

import { useRef, useState } from "react";
import { ArrowRightIcon, CheckIcon, RotateCcwIcon } from "lucide-react";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { describe, isOpen, isSolved, NO_PROGRESS, readLevel, sanitizeProgress, trace, withSolved } from "./beam.mjs";
import { Board } from "./board";
import { LEVELS, PROGRESS_KEY } from "./levels.mjs";
import styles from "./theme.module.css";
import type { Lean } from "./types";

const BOARDS = LEVELS.map(readLevel);
const clean = (stored: unknown) => sanitizeProgress(stored, LEVELS.length);
const plural = (n: number) => `${n} ${n === 1 ? "turn" : "turns"}`;

/** A puzzle as it is being played: which one, each mirror's quarter turns, and the turns made. */
type Play = { id: string; turns: number[]; moves: number };
const fresh = (index: number): Play => ({
  id: LEVELS[index].id,
  turns: BOARDS[index].mirrors.filter((m) => !m.fixed).map((m) => (m.lean === "/" ? 0 : 1)),
  moves: 0,
});

/**
 * The game. Which puzzle is open and the fewest turns each took are kept in
 * this browser; the position on the board is not, so a puzzle always opens
 * as it was set.
 */
export function Prism() {
  const [progress, setProgress] = usePersistentState(PROGRESS_KEY, NO_PROGRESS, clean);
  const [play, setPlay] = useState<Play>(() => fresh(0));
  const title = useRef<HTMLHeadingElement>(null);

  const index = progress.level;
  const level = LEVELS[index];
  const board = BOARDS[index];
  // Progress is read after the page loads, so the puzzle open may not be the one being played yet.
  const { turns, moves } = play.id === level.id ? play : fresh(index);
  const leans: Lean[] = turns.map((turn) => (turn % 2 === 0 ? "/" : "\\"));
  const found = trace(board, leans);
  const solved = isSolved(board, found);
  const last = index === LEVELS.length - 1;
  const everything = LEVELS.every((_, i) => (progress.best[i] ?? 0) > 0);

  function turn(mirror: number) {
    // A solved board is finished: another press must not undo it.
    if (solved) return;
    const next = turns.map((value, i) => (i === mirror ? value + 1 : value));
    setPlay({ id: level.id, turns: next, moves: moves + 1 });
    const after = trace(board, next.map((value) => (value % 2 === 0 ? "/" : "\\")));
    if (isSolved(board, after)) setProgress(withSolved(progress, index, moves + 1));
  }

  function open(next: number) {
    if (next === index || !isOpen(progress, next)) return;
    setProgress({ ...progress, level: next });
    setPlay(fresh(next));
    // To the puzzle's name, not to a button a second Enter would press again.
    title.current?.focus();
  }

  const status = solved
    ? `Solved in ${plural(moves)}. ${moves === level.par ? "That is the fewest possible." : `The fewest possible is ${level.par}.`}${last && everything ? " All five puzzles are solved." : ""}`
    : describe(board, found);

  return (
    <div className={cn(styles.stage, "mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:py-10")}>
      <div className="flex flex-col gap-1.5">
        <p className="annotation text-muted-foreground">
          Puzzle {index + 1} of {LEVELS.length}
        </p>
        <h2 ref={title} tabIndex={-1} className="font-display text-2xl leading-tight font-[650] sm:text-3xl">
          {level.name}
        </h2>
        <p className="text-pretty text-muted-foreground">{level.hint}</p>
      </div>

      <Board board={board} turns={turns} found={found} solved={solved} onTurn={turn} />

      <p role="status" data-prism-status={solved ? "solved" : found.end} className={cn("min-h-12 text-pretty", solved ? "font-medium" : "text-muted-foreground")}>
        {status}
      </p>

      <div className="flex items-center justify-between gap-3">
        <p className="annotation flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
          <span data-prism-turns>Turns {moves}</span>
          <span>Fewest possible {level.par}</span>
          {(progress.best[index] ?? 0) > 0 && <span data-prism-best>Your best {progress.best[index]}</span>}
        </p>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" className="h-11 min-w-11 px-3" onClick={() => setPlay(fresh(index))}>
            <RotateCcwIcon aria-hidden />
            <span className="sr-only sm:not-sr-only">Start again</span>
          </Button>
          <Button className="h-11 min-w-11 px-3" aria-disabled={!solved || undefined} onClick={() => solved && open(last ? 0 : index + 1)}>
            <span className="sr-only sm:not-sr-only">{last ? "First puzzle" : "Next puzzle"}</span>
            <ArrowRightIcon aria-hidden />
          </Button>
        </div>
      </div>

      <nav aria-label="Puzzles" className="border-t pt-5">
        <ol className="flex flex-wrap gap-2">
          {LEVELS.map((each, i) => {
            const best = progress.best[i] ?? 0;
            const locked = !isOpen(progress, i);
            return (
              <li key={each.id}>
                <button
                  type="button"
                  aria-current={i === index ? "true" : undefined}
                  aria-disabled={locked || undefined}
                  aria-label={`Puzzle ${i + 1}, ${each.name}: ${locked ? "locked until the one before is solved" : best > 0 ? `solved in ${plural(best)}` : "not solved yet"}`}
                  onClick={() => open(i)}
                  className={cn(
                    "annotation relative flex size-11 items-center justify-center rounded-lg border transition-colors",
                    i === index ? "border-2 border-signal text-foreground" : "text-muted-foreground",
                    locked ? "cursor-not-allowed border-dashed bg-muted" : "hover:bg-muted active:bg-muted",
                  )}
                >
                  {i + 1}
                  {best > 0 && <CheckIcon aria-hidden className="absolute top-0.5 right-0.5 size-3" />}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
