# Nightwire — How It Works

## What It Does
A personal task manager with a cyber look. You type a task with its day, priority and project in one line, see how loaded the next seven days are, move late tasks to a new day in two presses, and search everything you wrote down.

## Architecture

```
QuickAdd ── parseLine ───┐   (findDay reads the day)
RescheduleMenu (day) ────┤
TaskRow (done, start) ───┼─► change() ─► useTasks ─► usePersistentState
TaskForm (save, delete) ─┤   (view       (undo)      "nightwire:tasks"
UndoToast (undo) ────────┘   transition)             (localStorage, sanitized)
                                                          │
           useToday (the visitor's day) ──────────┐       ▼
           Filter { day, project }, search ───────┼──► Task[]
                                                  ▼       │
                              ┌───────────────────┴───────┤
                              ▼                           ▼
                          weekLoad                   groupTasks
                              ▼                           ▼
                          WeekStrip                   TaskList
```

## Frontend
- **State**: the task list is saved under `trail:nightwire:tasks`, in this browser only. Until the first change it shows sample tasks dated from today. An emptied list stays empty.
- **Sample tasks**: while any are left, a line above the list offers to clear them. Clearing takes only samples whose title, notes and project are as shipped (ticking or moving one doesn't make it yours), and can be undone.
- **Quick add**: `#name` sets the project and `!high`, `!medium` or `!low` (or `!1` to `!3`) the priority, anywhere in the line. A day goes last. What was understood shows under the field as buttons: pressing one puts its words back in the title and turns it into an offer, pressing an offer applies it. The active filters' day and project show there too, and can be left out.
- **Days it applies**: `today`, `tomorrow` (`tmr`), weekdays, `this friday`, `next friday` (in next week, Monday first), `this weekend` (Saturday), `next week` (Monday), `5 jan`, `Jan 5th 2027`, `2027-01-05`, each with or without `on`, `by` or `due`. A weekday is always ahead: "fri" on a Friday means next week. A date without a year is the next one.
- **Days it only offers**: anything that could be the title's own words. That is `sun`, `sat` and `wed` alone; `in 3 days` and `next month`; a day after a word that needs it ("Plan next week", "Read about Monday", "chapter 3 mar") or after a colon or comma; lines about a day ("Check what happens on 1 jan"); a capitalised day after a capitalised word ("Watch Ghostly Friday", but also "Call Sam Friday"); and past dates. `by` or `due` makes most of these clear: "by sun", "due in 3 days".
- **Days it leaves alone**: repeats and names ("every monday", "last friday", "black friday"), dates that don't exist, a day that isn't last, and a line that is nothing but a day. A time stays in the title, because tasks have no time.
- **Week strip**: one block per open task, up to five (the day's accessible name has the full count). As shipped, yellow is high priority, blue medium, outlined low, red overdue. Overdue tasks stack on today. Pressing a day filters the list; pressing it again clears the filter.
- **List**: Overdue, In progress, To do, Done. A late task is under Overdue whether or not it was started. Each section is sorted by due day, then priority, then age, with undated tasks last. The checkbox completes a task, the play button starts or pauses it, and the title opens it for editing. An icon after the title says a task has notes.
- **Reschedule**: a late task has a calendar button: Today, Tomorrow, Next week (Monday), Pick a date (opens the edit panel on its date) or No date. With two or more late tasks, Reschedule all moves those shown. Both can be undone.
- **Search**: the button beside the title opens it, Escape closes it. Every word must be in the title, notes or project, in any order; case and accents don't matter. Matches are marked, with the line of the notes when that is where a word was found. Search works within the active filters and says how many more match outside them. A task added or edited while searching is never hidden.
- **Undo**: completing (from the list or the edit panel), deleting and clearing done tasks can be undone for 8 seconds. The time stops while Undo is pointed at or focused, and other changes don't end it. Only the latest is offered. Undo puts back only the tasks and fields it concerns, so later changes stay.
- **Unsaved edits**: closing the edit panel by any route (Escape, the close button, pressing outside) with changes in it asks: Save, Keep editing or Discard. Reloading or closing the tab shows the browser's own question. The browser's Back button does not ask.
- **Two tabs**: Save writes only the fields you changed onto the task as it is now, so it keeps what another tab changed in the others. If the other tab deleted the task, saving a change brings it back.
- **Editing under a filter**: if a new day or project would hide the task, the filters clear.
- **Motion**: list changes run in a view transition. A completed title glitches for 360 ms. Both are off with reduced motion.
- **Focus**: a row that changes section is a new element, so focus moves to the same button in its new place, or to the list if the row is gone. Closing the edit panel returns focus to the task's title, wherever it now is.
- **High contrast**: with forced colours (Windows high contrast) the shapes are drawn in system colours, so outlines, ticks, the selected filter and priority stay visible.
- **Responsive**: one column at every width. On a phone the week strip's blocks are half height, spacing is tighter and the project filters are one row that scrolls sideways, so the list starts within 360px of the prototype's top. Editing opens a side panel from `lg:` up and a bottom sheet below. Add is icon-only below `sm:`. Tap targets are at least 44px.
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
- Base UI's menu, for Reschedule

## Component Tree
```
NightwirePage (page.tsx, server: checks access, passes PrototypeHeader)
└─ NightwirePrototype (prototype.tsx)
   └─ Shell (client: theme, saved look, column)
      └─ Nightwire (client: waits for the visitor's day)
         └─ Board (owns filter, editor and changes)
            ├─ SearchBox
            ├─ WeekStrip
            ├─ QuickAdd
            ├─ ProjectFilter
            ├─ TaskList
            │  ├─ RescheduleMenu (all)
            │  └─ TaskRow
            │     ├─ PriorityMark, Marked
            │     └─ RescheduleMenu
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
├─ day-phrase.mjs       the day at its end: applied, offered or left alone
├─ search.mjs           matching, marking, the line of notes
├─ tasks.mjs            sorting, grouping, week load, sanitizing
├─ changes.mjs          edits and undo as changed fields
├─ *.test.mjs           unit tests for the logic
├─ use-tasks.ts, use-media-query.ts, transition.ts
├─ nightwire.tsx        state owner
├─ quick-add.tsx, search-box.tsx, marked.tsx
├─ task-list.tsx, reschedule-menu.tsx
├─ task-panel.tsx, task-form.tsx, unsaved-prompt.tsx
└─ undo-toast.tsx

components/nightwire/   shared with Nightwire Tuner: theme, look, fonts, types,
                        dates, week strip, project filter, task row, choice, button, text field
```
