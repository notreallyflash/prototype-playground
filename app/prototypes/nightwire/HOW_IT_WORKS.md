# Nightwire — How It Works

## What It Does
A personal task manager with a cyber look. You type a task with its day, priority and project in one line, see how loaded the next seven days are, and move tasks from To do to In progress to Done.

## Architecture

```
QuickAdd ── parseDraft ──┐
TaskRow (done, start) ───┼─► change() ─► useTasks ─► usePersistentState
TaskForm (save, delete) ─┤   (view       (undo)      "nightwire:tasks"
UndoToast (undo) ────────┘   transition)             (localStorage, sanitized)
                                                          │
           useToday (the visitor's day) ──────────┐       ▼
           Filter { day, project } ───────────────┼──► Task[]
                                                  ▼       │
                              ┌───────────────────┴───────┤
                              ▼                           ▼
                          weekLoad                   groupTasks
                              ▼                           ▼
                          WeekStrip                   TaskList
```

## Frontend
- **State**: the task list is saved under `trail:nightwire:tasks`, in this browser only. Until the first change it shows sample tasks dated from today. An emptied list stays empty.
- **Quick add**: `#name` sets the project and `!high`, `!medium` or `!low` (or `!1` to `!3`) the priority, anywhere in the line. `today`, `tomorrow` or a weekday counts only as the last word, so "Sun shield order" stays a title. A weekday is always ahead: "fri" on a Friday means next week. What was understood shows under the input while typing. A new task takes the active filters' day and project unless the line names others.
- **Week strip**: one block per open task, up to five (the day's accessible name has the full count). As shipped, yellow is high priority, blue medium, outlined low, red overdue. Overdue tasks stack on today. Pressing a day filters the list; pressing it again clears the filter.
- **List**: In progress, To do, Done. Each is sorted by due day, then priority, then age, with undated tasks last. The checkbox completes a task, the play button starts or pauses it, and the title opens it for editing.
- **Undo**: completing (from the list or the edit panel), deleting and clearing done tasks can be undone for 8 seconds. The time stops while Undo is pointed at or focused, and other changes don't end it. Only the latest is offered. Undo puts back only the tasks and fields it concerns, so later changes stay.
- **Unsaved edits**: closing the edit panel by any route (Escape, the close button, pressing outside) with changes in it asks: Save, Keep editing or Discard. Reloading or closing the tab shows the browser's own question. The browser's Back button does not ask.
- **Two tabs**: Save writes only the fields you changed onto the task as it is now, so it keeps what another tab changed in the others. If the other tab deleted the task, saving a change brings it back.
- **Editing under a filter**: if a new day or project would hide the task, the filters clear.
- **Motion**: list changes run in a view transition. A completed title glitches for 360 ms. Both are off with reduced motion.
- **Focus**: a row that changes section is a new element, so focus moves to the same button in its new place, or to the list if the row is gone. Closing the edit panel returns focus to the task's title, wherever it now is.
- **High contrast**: with forced colours (Windows high contrast) the shapes are drawn in system colours, so outlines, ticks, the selected filter and priority stay visible.
- **Responsive**: one column at every width. Editing opens a side panel from `lg:` up and a bottom sheet below. Add is icon-only below `sm:`. Tap targets are at least 44px.
- **Theme**: `components/nightwire/theme.module.css` redefines Trail's colour tokens inside the prototype only. The accent, yellow as shipped, is always a fill under dark text; lines and focus turn to dark violet in light mode, where yellow would be too faint.
- **Look**: Nightwire Tuner can change the theme's values and each component's shape and size. The saved look (`trail:nightwire:look`) is read on mount, so a changed look replaces the shipped one just after the page appears.
- **Control panel**: none here; the design values are tuned in Nightwire Tuner.

## API
None.

## AI Usage
None.

## Key Dependencies
- Chakra Petch, through `next/font` (downloaded at build time, served by Trail)
- `components/nightwire/`: theme, look and display components, shared with Nightwire Tuner
- Shared: `usePersistentState`, `components/ui/` button, input, label and sheet

## Component Tree
```
NightwirePage (page.tsx, server: checks access, passes PrototypeHeader)
└─ NightwirePrototype (prototype.tsx)
   └─ Shell (client: theme, saved look, column)
      └─ Nightwire (client: waits for the visitor's day)
         └─ Board (owns filter, editor and changes)
            ├─ WeekStrip
            ├─ QuickAdd
            ├─ ProjectFilter
            ├─ TaskList
            │  └─ TaskRow
            │     └─ PriorityMark
            ├─ TaskPanel
            │  ├─ TaskForm
            │  │  └─ Choice (status, priority)
            │  └─ UnsavedPrompt
            └─ UndoToast
```

## Error Handling
- Storage access is wrapped in try/catch. If storage is full or unavailable, tasks last until the tab closes, a message says they aren't saved, and the next change that fits saves everything.
- `sanitizeTasks` repairs stored tasks field by field and drops any without a valid id and title.
- A task can't be saved without a title; the form says so.
- Ids use `crypto.getRandomValues`, which also works on a plain-HTTP network address.

## File Structure
```
nightwire/
├─ page.tsx             thin internal page: access check, title, Trail header
├─ prototype.tsx        entry point
├─ metadata.json
├─ HOW_IT_WORKS.md
├─ shell.tsx            themed page area
├─ data.ts              storage key, sample tasks
├─ parse.mjs            the quick-add line
├─ tasks.mjs            sorting, grouping, week load, sanitizing
├─ changes.mjs          edits and undo as changed fields
├─ nightwire.test.mjs, changes.test.mjs   unit tests for the logic
├─ use-tasks.ts, use-media-query.ts, transition.ts
├─ nightwire.tsx        state owner
├─ quick-add.tsx, task-list.tsx
├─ task-panel.tsx, task-form.tsx, unsaved-prompt.tsx
└─ undo-toast.tsx

components/nightwire/   shared with Nightwire Tuner: theme, look, fonts, types,
                        dates, week strip, project filter, task row, choice, button, text field
```
