"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { TASKS_KEY, UNDO_MS, sampleTasks } from "./data";
import { sanitizeTasks, upsert } from "./tasks.mjs";
import type { Task } from "@/components/nightwire/types.mjs";

export type Undo = { message: string; before: Task[] };

/** The task list, saved in this browser, and the last change that can be undone. */
export function useTasks(today: string) {
  const [stored, setStored] = usePersistentState<Task[] | null>(TASKS_KEY, null, sanitizeTasks);
  const tasks = useMemo(() => stored ?? sampleTasks(today), [stored, today]);
  const [undo, setUndo] = useState<Undo | null>(null);

  // A view transition applies its change a frame late. Two quick presses must
  // build on each other, not on the list as it was when they were pressed.
  const latest = useRef(tasks);
  useLayoutEffect(() => {
    latest.current = tasks;
  }, [tasks]);

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [undo]);

  const write = (next: Task[], nextUndo: Undo | null) => {
    latest.current = next;
    setStored(next);
    setUndo(nextUndo);
  };

  return {
    tasks,
    undo,
    save: (task: Task, message?: string) => {
      const before = latest.current.filter(({ id }) => id === task.id);
      write(upsert(latest.current, [task]), message ? { message, before } : null);
    },
    remove: (ids: string[], message: string) => {
      const before = latest.current.filter(({ id }) => ids.includes(id));
      write(latest.current.filter(({ id }) => !ids.includes(id)), { message, before });
    },
    restore: (last: Undo) => write(upsert(latest.current, last.before), null),
  };
}
