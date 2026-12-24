"use client";

import { useEffect, useRef, useState } from "react";
import { KitButton } from "@/components/nightwire/kit-button";
import { draftChanges, toDraft } from "./changes.mjs";
import type { TaskDraft } from "./changes.mjs";
import { NO_FILTER } from "./data";
import { isOverdue, longDay } from "@/components/nightwire/dates.mjs";
import { ProjectFilter } from "@/components/nightwire/project-filter";
import { QuickAdd } from "./quick-add";
import { TaskForm } from "./task-form";
import { TaskList } from "./task-list";
import { TaskPanel } from "./task-panel";
import { groupTasks, matches, newTaskId, projectsOf, weekLoad } from "./tasks.mjs";
import { withViewTransition } from "./transition";
import type { Draft, Filter, Status, Task } from "@/components/nightwire/types.mjs";
import { UndoToast } from "./undo-toast";
import { UnsavedPrompt } from "./unsaved-prompt";
import { useTasks } from "./use-tasks";
import { useToday } from "@/components/nightwire/use-today";
import { WeekStrip } from "@/components/nightwire/week-strip";

/** `task` as it was opened, `draft` as typed; `asking` whether to save before closing. */
type Editor = { task: Task; draft: TaskDraft; open: boolean; asking: boolean };

/** Waits for the visitor's own day and saved tasks, which the server can't know. */
export function Nightwire() {
  const today = useToday();
  return today ? <Board today={today} /> : <div aria-busy="true" className="min-h-dvh" />;
}

function Board({ today }: { today: string }) {
  const { tasks, saved, undo, add: addTask, edit, remove, restore, forgetUndo } = useTasks(today);
  const [chosen, setChosen] = useState<Filter>(NO_FILTER);
  const [glitchId, setGlitchId] = useState<string | null>(null);
  // The task stays while the panel closes, so its form doesn't vanish early.
  const [editor, setEditor] = useState<Editor | null>(null);
  const deleting = useRef<Task | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const week = weekLoad(tasks, today);
  const projects = projectsOf(tasks);
  // A filter goes when its last task or its day does.
  const filter: Filter = {
    day: week.some(({ day }) => day === chosen.day) ? chosen.day : null,
    project: chosen.project !== null && projects.includes(chosen.project) ? chosen.project : null,
  };
  const groups = groupTasks(tasks, filter, today);
  const shown = groups.doing.length + groups.todo.length + groups.done.length;
  const open = tasks.filter((task) => task.status !== "done").length;
  const late = tasks.filter((task) => isOverdue(task, today)).length;

  const edits = editor ? draftChanges(editor.task, editor.draft) : {};
  const unsaved = Boolean(editor?.open) && Object.keys(edits).length > 0;
  // Reloading or closing the tab asks too, in the browser's own words.
  useEffect(() => {
    if (!unsaved) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);

  /** Applies a change with rows sliding. If it moved or removed the focused control, focus follows, or goes to the list. */
  const change = (update: () => void, control?: string) =>
    withViewTransition(() => {
      update();
      requestAnimationFrame(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        const target = (control && document.getElementById(control)) || list.current;
        target?.focus({ preventScroll: true });
      });
    });

  const add = (draft: Draft) => {
    const task: Task = {
      id: newTaskId(),
      title: draft.title,
      notes: "",
      project: draft.project ?? filter.project,
      priority: draft.priority ?? "medium",
      due: draft.due ?? filter.day,
      status: "todo",
      createdAt: new Date().toISOString(),
    };
    change(() => {
      addTask(task);
      // Never add a task the filter would hide.
      if (!matches(task, filter, today)) setChosen(NO_FILTER);
    });
  };

  const setStatus = (task: Task, status: Status, control: string) =>
    change(() => {
      setGlitchId(status === "done" ? task.id : null);
      edit(task, { status }, status === "done" ? `Done: ${task.title}` : undefined);
    }, control);

  const saveEdits = () => {
    if (!editor) return;
    if (!unsaved) return setEditor({ ...editor, open: false });
    const completed = edits.status === "done";
    const task = edit(editor.task, edits, completed ? `Done: ${edits.title ?? editor.task.title}` : undefined);
    // Moving a task out of the filter must not make it vanish.
    if ((edits.project !== undefined || edits.due !== undefined) && !matches(task, filter, today)) setChosen(NO_FILTER);
    setEditor({ ...editor, open: false, asking: false });
  };

  const afterClose = () => {
    const task = deleting.current;
    deleting.current = null;
    if (task) change(() => remove([task.id], `Deleted: ${task.title}`));
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h1 className="text-4xl leading-none font-bold tracking-tight sm:text-5xl">Nightwire</h1>
        <p className="annotation text-muted-foreground">
          {open} open{late > 0 && <span className="text-destructive"> · {late} overdue</span>}
        </p>
      </div>
      {!saved && (
        <p role="alert" className="text-sm text-destructive">
          Not saved: this browser&apos;s storage is full or blocked. Your changes last until you close this tab.
        </p>
      )}
      <WeekStrip week={week} today={today} selected={filter.day} onSelect={(day) => change(() => setChosen({ ...filter, day }))} />
      <QuickAdd today={today} onAdd={add} />
      <ProjectFilter projects={projects} selected={filter.project} onSelect={(project) => change(() => setChosen({ ...filter, project }))} />

      <div ref={list} tabIndex={-1} role="region" aria-label="Tasks" className="flex flex-col gap-6 outline-hidden">
        <TaskList
          groups={groups}
          today={today}
          glitchId={glitchId}
          onStatus={setStatus}
          onEdit={(task) => setEditor({ task, draft: toDraft(task), open: true, asking: false })}
          onClearDone={(done) =>
            change(() => remove(done.map(({ id }) => id), `Cleared ${done.length} done ${done.length === 1 ? "task" : "tasks"}`))
          }
        />
        {shown === 0 && (
          <div className="flex flex-col items-start gap-3 py-6">
            <p className="text-muted-foreground">
              {tasks.length === 0
                ? "No tasks yet. Type one above."
                : `Nothing${filter.project ? ` in #${filter.project}` : ""}${filter.day ? ` due ${longDay(filter.day)}` : ""}.`}
            </p>
            {tasks.length > 0 && (
              <KitButton tone="outline" onClick={() => change(() => setChosen(NO_FILTER))}>Show all tasks</KitButton>
            )}
          </div>
        )}
      </div>

      <TaskPanel
        open={editor?.open ?? false}
        // Closing with unsaved edits asks; closing again goes back to them.
        onClose={() => editor && setEditor({ ...editor, open: unsaved, asking: unsaved && !editor.asking })}
        onClosed={afterClose}
        returnFocus={() => document.getElementById(`edit-${editor?.task.id}`) ?? list.current}
        asking={editor?.asking ?? false}
        footer={
          <UnsavedPrompt
            open={editor?.asking ?? false}
            canSave={edits.title !== ""}
            onSave={saveEdits}
            onDiscard={() => editor && setEditor({ ...editor, open: false, asking: false })}
            onKeep={() => editor && setEditor({ ...editor, asking: false })}
          />
        }
      >
        {editor && (
          <TaskForm
            key={editor.task.id}
            draft={editor.draft}
            projects={projects}
            onChange={(fields) => setEditor({ ...editor, draft: { ...editor.draft, ...fields } })}
            onSave={saveEdits}
            onDelete={() => {
              // Removed once the panel has closed, so the list is seen closing the gap.
              deleting.current = editor.task;
              setEditor({ ...editor, open: false });
            }}
          />
        )}
      </TaskPanel>
      <UndoToast undo={undo} onUndo={(last) => change(() => restore(last))} onExpire={forgetUndo} />
    </div>
  );
}
