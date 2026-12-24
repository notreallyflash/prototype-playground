import type { Priority, Status } from "./types.mjs";

export const PRIORITY_LABELS: Record<Priority, string> = { high: "High", medium: "Medium", low: "Low" };
export const STATUS_LABELS: Record<Status, string> = { todo: "To do", doing: "In progress", done: "Done" };
