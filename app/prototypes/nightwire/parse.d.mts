import type { Filter, Priority } from "@/components/nightwire/types.mjs";

/** Something the line says, applied to the new task or only offered. */
export type Found = {
  key: string;
  /** the words it came from; null when it comes from an active filter */
  text: string | null;
  applied: boolean;
} & ({ kind: "due" | "project"; value: string } | { kind: "priority"; value: Priority });

export type Choices = Record<string, boolean>;

/** What the quick-add line means now. Missing parts are null. */
export type Line = { title: string; due: string | null; priority: Priority | null; project: string | null; found: Found[] };

export function normalizeProject(text: string): string | null;
export function parseLine(input: string, today: string, choices?: Choices, filter?: Filter): Line;
