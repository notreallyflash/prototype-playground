# Nightwire: record

## Purpose
A personal task manager with a look of its own: type a task with its day, priority and project in one line, see what is overdue and what is for today, see how loaded the week is, and move work to a quieter day.

## Problem or question
Not asked yet. No document records the question Nightwire was built to answer.

What it shows, as a matter of fact: that a prototype in Trail can carry its own visual character inside Trail's frame (D-19), and that its look can be edited live from a second prototype, Nightwire Tuner (C-20).

## Requested by
Not asked yet. No colleague or team asked for it. It was added on 24 December 2026; its daily flow was reworked the same day at the owner's request, with Todoist and TickTick as references (C-22).

## Success test
None was set when it was built.

Proposed, not yet agreed by the owner: someone who has not seen it adds a dated task in one line, moves it to another day and finds it again, without help.

## Stage
**Working prototype**

It runs in Trail on the computer Trail is built on. It is not deployed.

## What exists
- One-line entry that reads a day, a priority and a project, and shows what it understood as buttons that can be switched off.
- Overdue tasks first, with rescheduling for one or all, then Today, Coming up and No date.
- The week's load as blocks beside the list; a task can be dropped on a day, or moved with the calendar button.
- Search, Undo, and a first-visit guide of three things to try.
- Tasks kept in this browser only. Sample tasks are shown until the first change.
- Kuwait's day, whatever the device is set to.

Not built: the sample tasks cannot be brought back once changed. No accounts, no syncing, no reminders.

## Decisions
- **C-20 (proposed, awaiting the owner's review):** Nightwire and its tuner share one kit of components and one saved look. Nightwire only reads the look.
- **C-21 (proposed):** an edit saves only the fields that changed, and a refused save is reported.
- **C-22 (proposed):** a clear date at the end of a line is applied, a doubtful one is only offered, and the typed line never changes.
- **C-25 (proposed):** the week stays beside the list and takes dropped tasks; dragging is for a mouse, and every task also has a button.
- **C-29 (proposed):** open tasks are shown as Today, Coming up and No date.
- **C-34 (owner set the standard):** Kuwait's day and a week that starts on Sunday.

## Guided review
Review Mode has a plan of three scenarios and six tasks:

1. Add a task in one line.
2. Plan the week.
3. Find and finish.

Tasks added, moved or completed during a review stay in Nightwire in this browser afterwards.

Findings reach this record by hand. After a review, copy its summary as Markdown, read it with the owner, and add only what was agreed under Iterations, as a dated entry. A finding is one person's observation until then: it is not a verified defect, and it does not change the stage.

## Iterations
### 2026-12-24 Built, then reworked the same day
- Added as a task manager with a cyber look.
- A review the owner asked for found tasks, edits and looks could be lost. Fixed: edits save changed fields only, and closing with unsaved edits asks.
- The daily flow was made quicker: dates read from the line, overdue first.

### 2026-12-29 The week beside the list
- The week and projects stay in view on a wide screen and take dropped tasks; a first-visit guide; the list says what is for today.

### 2026-12-30 First screen, width and Kuwait's day
- Clearer first screen, counts and edits; the full width of a desktop screen; Kuwait's day whatever the device says.

### 2027-01-01 Record started
- This record was written from the code, the decisions and the commit history. No review by a person outside the project has been recorded yet.

## Next action
No decision has been made about Nightwire's future.

- Owner: say what question Nightwire should answer, or record that it is a demonstration of a scoped look and nothing more.
- Then: one guided review by someone who has not seen it, and the agreed findings added here.
