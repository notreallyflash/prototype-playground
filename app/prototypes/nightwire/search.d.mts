import type { Task } from "@/components/nightwire/types.mjs";

export type Piece = { text: string; hit: boolean };

export function searchTerms(query: string): string[];
export function matchesSearch(task: Task, terms: readonly string[]): boolean;
export function markMatches(text: string, terms: readonly string[]): Piece[];
export function notesExcerpt(task: Task, terms: readonly string[]): string | null;
