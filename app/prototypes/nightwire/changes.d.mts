import type { Priority, Status, Task } from "@/components/nightwire/types.mjs";

/** The edit form's fields as typed: empty text for no project or day. */
export type TaskDraft = { title: string; notes: string; project: string; priority: Priority; due: string; status: Status };

/** One task before and after; `after` is null when it was removed. */
export type Change = { before: Task; after: Task | null };

export function toDraft(task: Task): TaskDraft;
export function changedFields(from: Task, to: Task): Partial<Task>;
export function draftChanges(task: Task, draft: TaskDraft): Partial<Task>;
export function applyEdit(tasks: readonly Task[], opened: Task, fields: Partial<Task>): { tasks: Task[]; change: Change; task: Task };
export function undoChanges(tasks: Task[], changes: readonly Change[]): Task[];
