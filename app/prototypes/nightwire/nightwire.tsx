"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { SearchIcon, XIcon } from "lucide-react";
import { KitButton } from "@/components/nightwire/kit-button";
import { draftChanges, toDraft } from "./changes.mjs";
import type { TaskDraft } from "./changes.mjs";
import { NO_FILTER, sampleTasks } from "./data";
import { longDay } from "@/components/nightwire/dates.mjs";
import type { Line } from "./parse.mjs";
import { ProjectFilter } from "@/components/nightwire/project-filter";
import { QuickAdd } from "./quick-add";
import { SearchBox } from "./search-box";
import { matchesSearch, searchTerms } from "./search.mjs";
import { TaskForm } from "./task-form";
import { TaskList } from "./task-list";
import { TaskPanel } from "./task-panel";
import { dayInSentence, groupTasks, matches, newTaskId, projectsOf, untouchedSamples, weekLoad } from "./tasks.mjs";
import { withViewTransition } from "./transition";
import type { Filter, Status, Task } from "@/components/nightwire/types.mjs";
import { Button } from "@/components/ui/button";
import { UndoToast } from "./undo-toast";
import { UnsavedPrompt } from "./unsaved-prompt";
import { useTasks } from "./use-tasks";
import { useToday } from "@/components/nightwire/use-today";
import { WeekStrip } from "@/components/nightwire/week-strip";

/** `task` as it was opened, `draft` as typed; `asking` whether to save before closing; `field` is the one to start in. */
type Editor = { task: Task; draft: TaskDraft; open: boolean; asking: boolean; field?: "due" };

/** Waits for the visitor's own day and saved tasks, which the server can't know. */
export function Nightwire() {
  const today = useToday();
  return today ? <Board today={today} /> : <div aria-busy="true" className="min-h-dvh" />;
}

function Board({ today }: { today: string }) {
  const { tasks, saved, undo, add: addTask, edit, editAll, remove, restore, forgetUndo } = useTasks(today);
  const [chosen, setChosen] = useState<Filter>(NO_FILTER);
  const [glitchId, setGlitchId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const searchField = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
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
  const terms = searchTerms(query);
  const found = tasks.filter((task) => matchesSearch(task, terms));
  const shown = found.filter((task) => matches(task, filter, today));
  // Matches the filters hide, so a search never says "nothing" too soon.
  const outside = terms.length > 0 ? found.length - shown.length : 0;
  const groups = groupTasks(shown, today);
  const open = tasks.filter((task) => task.status !== "done").length;
  const samples = untouchedSamples(tasks, sampleTasks(today));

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

  const openSearch = () => {
    // Focused within the press, or a phone doesn't bring up its keyboard.
    flushSync(() => setSearching(true));
    searchField.current?.focus();
  };
  const closeSearch = () => {
    setQuery("");
    setSearching(false);
    searchButton.current?.focus();
  };

  /** Shows a task the filter or the search would hide: nothing just added or edited may vanish. */
  const reveal = (task: Task) => {
    if (!matches(task, filter, today)) setChosen(NO_FILTER);
    if (!matchesSearch(task, terms)) setQuery("");
  };

  const add = (line: Line) => {
    const task: Task = {
      id: newTaskId(),
      title: line.title,
      notes: "",
      project: line.project,
      priority: line.priority ?? "medium",
      due: line.due,
      status: "todo",
      createdAt: new Date().toISOString(),
    };
    change(() => {
      addTask(task);
      reveal(task);
    });
  };

  const reschedule = (late: Task[], day: string | null) => {
    const to = day ? `to ${dayInSentence(day, today)}` : "to no date";
    const message = late.length === 1 ? `Moved ${to}: ${late[0].title}` : `Moved ${late.length} tasks ${to}`;
    change(() => editAll(late, { due: day }, message), `edit-${late[0].id}`);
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
    // Ticking a late task under "today" may hide it; that has its own undo.
    if (edits.project !== undefined || edits.due !== undefined || edits.title !== undefined || edits.notes !== undefined) reveal(task);
    setEditor({ ...editor, open: false, asking: false });
  };

  const afterClose = () => {
    const task = deleting.current;
    deleting.current = null;
    if (task) change(() => remove([task.id], `Deleted: ${task.title}`));
  };

  return (
    <div className="flex flex-col gap-3 sm:gap-6">
      <div className="flex items-center gap-2">
        <h1 className="text-3xl leading-none font-bold tracking-tight sm:text-5xl">Nightwire</h1>
        <p className="annotation ml-auto text-muted-foreground">{open} open</p>
        <Button
          ref={searchButton}
          variant="ghost"
          size="icon"
          className="-mr-2 size-11 sm:mr-0"
          aria-label={searching ? "Close search" : "Search"}
          aria-expanded={searching}
          aria-controls="nightwire-search"
          onClick={searching ? closeSearch : openSearch}
        >
          {searching ? <XIcon aria-hidden /> : <SearchIcon aria-hidden />}
        </Button>
      </div>
      <SearchBox ref={searchField} open={searching} query={query} onChange={setQuery} onClose={closeSearch} />
      {!saved && (
        <p role="alert" className="text-sm text-destructive">
          Not saved: this browser&apos;s storage is full or blocked. Your changes last until you close this tab.
        </p>
      )}
      <WeekStrip week={week} today={today} selected={filter.day} onSelect={(day) => change(() => setChosen({ ...filter, day }))} />
      <QuickAdd today={today} filter={filter} onAdd={add} />
      <ProjectFilter projects={projects} selected={filter.project} onSelect={(project) => change(() => setChosen({ ...filter, project }))} />

      {samples.length > 0 && terms.length === 0 && (
        <div className="flex items-center justify-between gap-3 border-y text-sm text-muted-foreground" style={{ viewTransitionName: "nightwire-samples" }}>
          <p>{samples.length} sample {samples.length === 1 ? "task" : "tasks"} to try things on</p>
          <Button
            variant="ghost"
            className="-mr-2 h-11 px-3 text-foreground"
            onClick={() => change(() => remove(samples.map(({ id }) => id), `Cleared ${samples.length} sample ${samples.length === 1 ? "task" : "tasks"}`))}
          >
            Clear samples
          </Button>
        </div>
      )}
      <p role="status" className="sr-only">
        {terms.length > 0 && `${shown.length} ${shown.length === 1 ? "task" : "tasks"} found`}
      </p>

      <div ref={list} tabIndex={-1} role="region" aria-label="Tasks" className="flex flex-col gap-3 outline-hidden sm:gap-6">
        <TaskList
          groups={groups}
          today={today}
          glitchId={glitchId}
          terms={terms}
          onStatus={setStatus}
          onEdit={(task, field) => setEditor({ task, draft: toDraft(task), open: true, asking: false, field })}
          onReschedule={reschedule}
          onClearDone={(done) =>
            change(() => remove(done.map(({ id }) => id), `Cleared ${done.length} done ${done.length === 1 ? "task" : "tasks"}`))
          }
        />
        {shown.length === 0 && (
          <div className="flex flex-col items-start gap-3 py-6">
            <p className="text-muted-foreground">
              {tasks.length === 0
                ? "No tasks yet. Type one above."
                : `Nothing${terms.length > 0 ? ` matches “${query.trim()}”` : ""}${filter.project ? ` in #${filter.project}` : ""}${filter.day ? ` due ${longDay(filter.day)}` : ""}.`}
            </p>
            {tasks.length > 0 && terms.length === 0 && (
              <KitButton tone="outline" onClick={() => change(() => setChosen(NO_FILTER))}>Show all tasks</KitButton>
            )}
          </div>
        )}
        {outside > 0 && (
          <KitButton tone="outline" className="self-start" onClick={() => change(() => setChosen(NO_FILTER))}>
            Show {outside} more outside the filter
          </KitButton>
        )}
      </div>

      <TaskPanel
        open={editor?.open ?? false}
        // Closing with unsaved edits asks; closing again goes back to them.
        onClose={() => editor && setEditor({ ...editor, open: unsaved, asking: unsaved && !editor.asking })}
        onClosed={afterClose}
        startIn={editor?.field ? `nightwire-${editor.field}` : null}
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
