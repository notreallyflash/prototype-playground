// Shared shapes for Nightwire. Declarations only: the .mjs logic imports them
// in JSDoc as "./types.mjs". Days are local calendar days, "YYYY-MM-DD".

export type Status = "todo" | "doing" | "done";
export type Priority = "high" | "medium" | "low";

export type Task = {
  id: string;
  title: string;
  notes: string;
  /** lower-case name without the #, or null */
  project: string | null;
  priority: Priority;
  due: string | null;
  status: Status;
  /** ISO timestamp; breaks ties when sorting */
  createdAt: string;
};

export type Filter = { day: string | null; project: string | null };

/** What the quick-add line says. Missing parts are null. */
export type Draft = {
  title: string;
  project: string | null;
  priority: Priority | null;
  due: string | null;
};

export type DayLoad = {
  day: string;
  /** open tasks for that day, most urgent first; today's include overdue ones */
  tasks: Task[];
};
