import type { DayLoad, Filter, Priority, Status, Task } from "@/components/nightwire/types.mjs";

/** A section of the list. */
export type Group = "overdue" | Status;
/** Where an open task that isn't overdue belongs. */
export type When = "today" | "upcoming" | "undated";

export const PRIORITIES: readonly Priority[];
export const STATUSES: readonly Status[];
export const STRIP_DAYS: number;
export const TITLE_MAX: number;
export function newTaskId(source?: Crypto): string;
export function byUrgency(a: Task, b: Task): number;
export function isOnDay(task: Task, day: string, today: string): boolean;
export function matches(task: Task, filter: Filter, today: string): boolean;
export function groupTasks(tasks: readonly Task[], today: string): Record<Group, Task[]>;
export function splitByDay(open: readonly Task[], today: string): Record<When, Task[]>;
export function rescheduleDays(today: string, due?: string | null): { day: string; label: string }[];
export function dayInSentence(day: string, today: string): string;
export function untouchedSamples(tasks: readonly Task[], samples: readonly Task[]): Task[];
export function weekLoad(tasks: readonly Task[], today: string): DayLoad[];
export function projectsOf(tasks: readonly Task[]): string[];
export function upsert(tasks: readonly Task[], changed: readonly Task[]): Task[];
export function sanitizeTasks(stored: unknown): Task[] | null;
