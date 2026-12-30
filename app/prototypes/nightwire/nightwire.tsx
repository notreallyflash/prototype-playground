"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { SearchIcon, XIcon } from "lucide-react";
import { KitButton } from "@/components/nightwire/kit-button";
import { BoardSkeleton } from "./board-skeleton";
import { COLUMNS, MAIN, RAIL } from "./columns";
import { FirstSteps } from "./first-steps";
import { NEW_GUIDE, sanitizeGuide } from "./guide.mjs";
import type { Step } from "./guide.mjs";
import { AllDone, DayHeading, EmptyList } from "./list-states";
import { draftChanges, toDraft } from "./changes.mjs";
import type { TaskDraft } from "./changes.mjs";
import { EXAMPLE, GUIDE_KEY, NO_FILTER, sampleTasks } from "./data";
import type { Line } from "./parse.mjs";
import { ProjectFilter } from "@/components/nightwire/project-filter";
import { QuickAdd } from "./quick-add";
import type { QuickAddHandle } from "./quick-add";
import { SearchBox } from "./search-box";
import { matchesSearch, searchTerms } from "./search.mjs";
import { TaskForm } from "./task-form";
import { TaskList, moveBetweenTasks } from "./task-list";
import { TaskPanel } from "./task-panel";
import { dayInSentence, groupTasks, matches, newTaskId, projectsOf, untouchedSamples, weekLoad } from "./tasks.mjs";
import { withViewTransition } from "./transition";
import type { Filter, Status, Task } from "@/components/nightwire/types.mjs";
import { Button } from "@/components/ui/button";
import { UndoToast } from "./undo-toast";
import { UnsavedPrompt } from "./unsaved-prompt";
import { useDayDrag } from "./use-day-drag";
import { useTasks } from "./use-tasks";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { Tip } from "@/components/nightwire/tip";
import { useToday } from "@/components/nightwire/use-today";
import { WeekKey, WeekStrip } from "@/components/nightwire/week-strip";

/** `task` as it was opened, `draft` as typed; `asking` whether to save before closing; `field` is the one to start in. */
type Editor = { task: Task; draft: TaskDraft; open: boolean; asking: boolean; field?: "due" };

/** Waits for the current day and the visitor's saved tasks, which a page built earlier can't know. */
export function Nightwire() {
  const today = useToday();
  return today ? <Board today={today} /> : <BoardSkeleton />;
}

function Board({ today }: { today: string }) {
  const { tasks, saved, undo, add: addTask, edit, editAll, remove, restore, forgetUndo } = useTasks(today);
  const [chosen, setChosen] = useState<Filter>(NO_FILTER);
  const [glitchId, setGlitchId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [guide, setGuide] = usePersistentState(GUIDE_KEY, NEW_GUIDE, sanitizeGuide);
  const quickAdd = useRef<QuickAddHandle>(null);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const searchField = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  // The task stays while the panel closes, so its form doesn't vanish early.
  const [editor, setEditor] = useState<Editor | null>(null);
  const deleting = useRef<Task | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const projects = projectsOf(tasks);
  // A filter goes when its last task or its day does.
  const project = chosen.project !== null && projects.includes(chosen.project) ? chosen.project : null;
  // The week and the count cover what the list can show, so pressing a day never finds fewer tasks than it promised.
  const inProject = tasks.filter((task) => project === null || task.project === project);
  const week = weekLoad(inProject, today);
  const filter: Filter = { day: week.some(({ day }) => day === chosen.day) ? chosen.day : null, project };
  const terms = searchTerms(query);
  const found = tasks.filter((task) => matchesSearch(task, terms));
  const shown = found.filter((task) => matches(task, filter, today));
  // Matches the filters hide, so a search never says "nothing" too soon.
  const outside = terms.length > 0 ? found.length - shown.length : 0;
  const groups = groupTasks(shown, today);
  const open = inProject.filter((task) => task.status !== "done").length;
  const samples = untouchedSamples(tasks, sampleTasks(today));

  // Out of the way while the list is narrowed, or on a phone the result of the press is below the screen.
  const offerSamples = samples.length > 0 && terms.length === 0 && filter.day === null && filter.project === null;
  const shownOpen = shown.filter((task) => task.status !== "done").length;

  // Said only of the whole list: a filter or a search may be hiding today's tasks.
  const later = [...groups.doing, ...groups.todo].some((task) => task.due !== today);
  const freeToday =
    shownOpen > 0 && terms.length === 0 && filter.project === null
      ? `Nothing ${groups.overdue.length > 0 ? "else " : ""}is due today.${later ? " To bring a task forward, press its calendar button." : ""}`
      : undefined;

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

  const tried = (step: Step) => {
    if (!guide.tried.includes(step)) setGuide({ ...guide, tried: [...guide.tried, step] });
  };
  const selectDay = (day: string | null) => {
    if (day) tried("day");
    change(() => setChosen({ ...filter, day }));
  };
  const showAll = () => change(() => setChosen(NO_FILTER));
  const clearSamples = () =>
    change(() => remove(samples.map(({ id }) => id), `Cleared ${samples.length} sample ${samples.length === 1 ? "task" : "tasks"}`));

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
    tried("add");
    change(() => {
      setFreshId(task.id);
      addTask(task);
      reveal(task);
    });
  };

  const movedTo = (day: string | null, what = "") => `Moved ${what}to ${day ? dayInSentence(day, today) : "no date"}`;
  const reschedule = (moved: Task[], day: string | null) => {
    const message = moved.length === 1 ? `${movedTo(day)}: ${moved[0].title}` : movedTo(day, `${moved.length} tasks `);
    tried("move");
    change(() => editAll(moved, { due: day }, message), `edit-${moved[0].id}`);
  };
  const { drag, ghost, grab } = useDayDrag((task, day) => reschedule([task], day));

  const setStatus = (task: Task, status: Status, control: string) =>
    change(() => {
      setGlitchId(status === "done" ? task.id : null);
      edit(task, { status }, status === "done" ? `Done: ${task.title}` : undefined);
    }, control);

  const saveEdits = () => {
    if (!editor) return;
    if (!unsaved) return setEditor({ ...editor, open: false });
    const moved = edits.due !== undefined && Object.keys(edits).length === 1;
    if (edits.due !== undefined) tried("move");
    const what = edits.status === "done" ? "Done" : moved ? movedTo(edits.due ?? null) : "Saved";
    const task = edit(editor.task, edits, `${what}: ${edits.title ?? editor.task.title}`);
    // Ticking an overdue task under "today" may hide it; that has its own undo.
    if (edits.project !== undefined || edits.due !== undefined || edits.title !== undefined || edits.notes !== undefined) reveal(task);
    setEditor({ ...editor, open: false, asking: false });
  };

  const afterClose = () => {
    const task = deleting.current;
    deleting.current = null;
    if (task) change(() => remove([task.id], `Deleted: ${task.title}`));
  };

  return (
    <div className={COLUMNS}>
      <div className={RAIL}>
        <div className="flex items-center gap-2">
          <h1 className="text-3xl leading-none font-bold tracking-tight sm:text-5xl lg:text-4xl">Nightwire</h1>
          <p className="annotation ml-auto text-muted-foreground">{open} open</p>
          <Tip label={searching ? "Close search" : "Search your tasks"}>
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
          </Tip>
        </div>
        <SearchBox ref={searchField} open={searching} query={query} onChange={setQuery} onClose={closeSearch} />
        <WeekStrip week={week} today={today} selected={filter.day} onSelect={selectDay} dropDay={drag?.day} />
        <WeekKey className="-mt-3 hidden lg:flex" />
        <ProjectFilter projects={projects} selected={filter.project} onSelect={(project) => change(() => setChosen({ ...filter, project }))} />
      </div>

      <div className={MAIN}>
        {!saved && (
          <p role="alert" className="text-sm text-destructive">
            Not saved: this browser&apos;s storage is full or blocked. Your changes last until you close this tab.
          </p>
        )}
        <QuickAdd ref={quickAdd} today={today} filter={filter} onAdd={add} />

        {offerSamples && !guide.closed && (
          <FirstSteps
            tried={guide.tried}
            samples={samples.length}
            onExample={() => quickAdd.current?.start(EXAMPLE)}
            onClear={clearSamples}
            onClose={() => change(() => setGuide({ ...guide, closed: true }))}
          />
        )}
        {offerSamples && guide.closed && (
          <div className="flex items-center justify-between gap-3 border-y text-sm text-muted-foreground" style={{ viewTransitionName: "nightwire-samples" }}>
            <p>{samples.length} sample {samples.length === 1 ? "task" : "tasks"} to try things on</p>
            <Button
              variant="ghost"
              className="-mr-2 h-11 px-3 text-foreground"
              onClick={clearSamples}
            >
              Clear samples
            </Button>
          </div>
        )}
        <p role="status" className="sr-only">
          {terms.length > 0 && `${shown.length} ${shown.length === 1 ? "task" : "tasks"} found`}
        </p>

        <div ref={list} tabIndex={-1} role="region" aria-label="Tasks" onKeyDown={moveBetweenTasks} className="flex flex-col gap-3 outline-hidden sm:gap-6">
          {filter.day && <DayHeading day={filter.day} open={shownOpen} done={shown.length - shownOpen} onShowAll={() => selectDay(null)} />}
          {shown.length > 0 && shownOpen === 0 && terms.length === 0 && <AllDone day={filter.day} project={filter.project} />}
          <TaskList
            groups={groups}
            today={today}
            byDay={filter.day === null || filter.day === today}
            freeToday={freeToday}
            glitchId={glitchId}
            freshId={freshId}
            onGrab={grab}
            terms={terms}
            onStatus={setStatus}
            onEdit={(task, field) => setEditor({ task, draft: toDraft(task), open: true, asking: false, field })}
            onReschedule={reschedule}
            onClearDone={(done) =>
              change(() => remove(done.map(({ id }) => id), `Cleared ${done.length} done ${done.length === 1 ? "task" : "tasks"}`))
            }
          />
          {shown.length === 0 && (
            <EmptyList
              none={tasks.length === 0}
              query={terms.length > 0 ? query.trim() : ""}
              filter={filter}
              onExample={() => quickAdd.current?.start(EXAMPLE)}
              onAdd={() => quickAdd.current?.start()}
              onShowAll={showAll}
            />
          )}
          {outside > 0 && (
            <KitButton tone="outline" className="self-start" onClick={showAll}>
              Show {outside} more outside the filter
            </KitButton>
          )}
        </div>
      </div>

      {drag && (
        <div ref={ghost} aria-hidden className="pointer-events-none fixed top-0 left-0 z-50 max-w-64 truncate rounded-md border border-signal bg-card px-3 py-2 text-sm shadow-lg">
          {drag.task.title}
        </div>
      )}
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
