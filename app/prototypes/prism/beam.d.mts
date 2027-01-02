import type { Board, Cell, Lean, Level, Progress, Trace } from "./types";

export function turned(lean: Lean): Lean;
export function readLevel(level: Level): Board;
export function startingLeans(board: Board): Lean[];
export function trace(board: Board, leans: Lean[]): Trace;
export function isSolved(board: Board, found: Trace): boolean;
export function describe(board: Board, found: Trace): string;
export function place(cell: Cell): string;
export function layout(board: Board): string;
export const NO_PROGRESS: Progress;
export function sanitizeProgress(stored: unknown, count: number): Progress;
export function isOpen(progress: Progress, index: number): boolean;
export function withSolved(progress: Progress, index: number, turns: number): Progress;
