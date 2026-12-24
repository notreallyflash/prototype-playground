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
- **Week strip**: one block per open task, up to five (the day's accessible name has the full count). Yellow is high priority, blue medium, outlined low, red overdue. Overdue tasks stack on today. Pressing a day filters the list; pressing it again clears the filter.
- **List**: In progress, To do, Done. Each is sorted by due day, then priority, then age, with undated tasks last. The checkbox completes a task, the play button starts or pauses it, and the title opens it for editing.
- **Undo**: completing, deleting and clearing done tasks can be undone for 8 seconds. Undo puts back only the tasks it concerns, so other changes stay.
- **Motion**: list changes run in a view transition. A completed title glitches for 360 ms. Both are off with reduced motion.
- **Focus**: a row that changes section is a new element, so focus moves to the same button in its new place, or to the list if the row is gone.
- **Responsive**: one column at every width. Editing opens a side panel from `lg:` up and a bottom sheet below. Add is icon-only below `sm:`. Tap targets are at least 44px.
- **Theme**: `theme.module.css` redefines Trail's colour tokens inside the prototype only. Yellow is always a fill under dark text; lines and focus turn to dark violet in light mode, where yellow would be too faint.
- **Control panel**: none, because nothing here is a tunable parameter.

## API
None.

## AI Usage
None.

## Key Dependencies
- Chakra Petch, through `next/font` (downloaded at build time, served by Trail)
- Shared: `usePersistentState`, `components/ui/` button, input, label and sheet

## Component Tree
```
NightwirePage (page.tsx, server: checks access, passes PrototypeHeader)
└─ NightwirePrototype (prototype.tsx: theme and column)
   └─ Nightwire (client: waits for the visitor's day)
      └─ Board (owns filter, editor and changes)
         ├─ WeekStrip
         ├─ QuickAdd
         ├─ ProjectFilter
         ├─ TaskList
         │  └─ TaskRow
         │     └─ PriorityMark
         ├─ TaskPanel
         │  └─ TaskForm
         │     └─ Choice (status, priority)
         └─ UndoToast
```

## Error Handling
- Storage access is wrapped in try/catch. If storage is unavailable, tasks last for the session.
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
├─ types.d.mts          Task, Filter, Draft, DayLoad
├─ data.ts              labels, storage key, sample tasks
├─ dates.mjs            calendar-day arithmetic and labels
├─ parse.mjs            the quick-add line
├─ tasks.mjs            sorting, grouping, week load, sanitizing
├─ nightwire.test.mjs   unit tests for the three above
├─ theme.module.css     scoped tokens, wire grid, cut corner, glitch
├─ fonts.ts
├─ use-today.ts, use-tasks.ts, use-media-query.ts, transition.ts
├─ nightwire.tsx        state owner
├─ week-strip.tsx, quick-add.tsx, project-filter.tsx
├─ task-list.tsx, task-row.tsx, priority-mark.tsx
├─ task-panel.tsx, task-form.tsx, choice.tsx
└─ undo-toast.tsx
```
