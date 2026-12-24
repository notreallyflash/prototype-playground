"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useIsSaved, usePersistentState } from "@/components/control-panel/use-persistent-state";
import type { Task } from "@/components/nightwire/types.mjs";
import { applyEdit, undoChanges } from "./changes.mjs";
import type { Change } from "./changes.mjs";
import { TASKS_KEY, sampleTasks } from "./data";
import { sanitizeTasks } from "./tasks.mjs";

export type Undo = { message: string; changes: Change[] };

/** The task list, saved in this browser, and the last change that can be undone. */
export function useTasks(today: string) {
  const [stored, setStored] = usePersistentState<Task[] | null>(TASKS_KEY, null, sanitizeTasks);
  const saved = useIsSaved(TASKS_KEY);
  const tasks = useMemo(() => stored ?? sampleTasks(today), [stored, today]);
  const [last, setLast] = useState<Undo | null>(null);

  // A view transition applies its change a frame late. Two quick presses must
  // build on each other, not on the list as it was when they were pressed.
  const latest = useRef(tasks);
  useLayoutEffect(() => {
    latest.current = tasks;
  }, [tasks]);

  /** Without a new undo the last one stays: it takes back only its own change. */
  const write = (next: Task[], undo?: Undo) => {
    latest.current = next;
    setStored(next);
    if (undo) setLast(undo);
  };

  return {
    tasks,
    /** false when the browser refused to store the last change */
    saved,
    /** null once there is nothing left to take back */
    undo: last && undoChanges(tasks, last.changes) !== tasks ? last : null,
    add: (task: Task) => write([...latest.current, task]),
    /** Changes only these fields of the task as it is now, and returns the result. */
    edit: (opened: Task, fields: Partial<Task>, message?: string) => {
      const { tasks: next, change, task } = applyEdit(latest.current, opened, fields);
      write(next, message ? { message, changes: [change] } : undefined);
      return task;
    },
    /** The same change to several tasks, undone together. */
    editAll: (opened: Task[], fields: Partial<Task>, message: string) => {
      const changes: Change[] = [];
      let next = latest.current;
      for (const task of opened) {
        const result = applyEdit(next, task, fields);
        next = result.tasks;
        changes.push(result.change);
      }
      write(next, { message, changes });
    },
    remove: (ids: string[], message: string) => {
      const gone = latest.current.filter(({ id }) => ids.includes(id));
      write(latest.current.filter(({ id }) => !ids.includes(id)), { message, changes: gone.map((before) => ({ before, after: null })) });
    },
    restore: (undo: Undo) => {
      write(undoChanges(latest.current, undo.changes));
      setLast(null);
    },
    forgetUndo: () => setLast(null),
  };
}
