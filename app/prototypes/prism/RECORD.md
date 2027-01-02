# Prism

## Purpose

A small puzzle game: turn mirrors so a beam of light reaches a receiver. It is Trail's first game, and the sixth prototype that runs in it.

## Problem or question

Two questions, both about Trail and neither about games as a business:

- Can something played, not used for a task, be built under the same rules as the other prototypes (one folder, pure logic with tests, keyboard and screen-reader access, both themes, a review plan) without bending them?
- Can a puzzle explain itself with one line of text and a board, with no tutorial screens?

Neither has been put to anyone outside the project.

## Requested by

The owner, on 2 January 2027, as one additional experiment; the owner's brief says the supervisor had allowed one. No colleague asked for it, and the supervisor's permission is not recorded anywhere else in this repository.

## Success test

Proposed, not yet agreed by the owner: someone who has not seen Prism solves the first three puzzles without being told the rules, and can say afterwards what a block does.

## Stage

**Working prototype**

It runs in Trail on the computer Trail is built on. It is not deployed, and it is five puzzles, not a finished game.

## What exists

- Five handmade puzzles on boards of at most six cells each way. Each starts unsolved and has exactly one solution, which a unit test proves by trying every position.
- Mirrors that turn on a press, a tap, Enter or Space; one fixed mirror; blocks that stop the beam; lenses that must be lit.
- A line under the board that says where the beam ends now, and the turns taken against the fewest possible.
- Progress kept in this browser: the puzzle that is open, and the fewest turns for each solved one.
- A board described in words for screen readers.

Not built, on purpose: a timer, scores shared with anyone, accounts, sound, a level editor, hints that solve a puzzle, and more than five puzzles.

## Decisions

- **The owner, 2 January 2027:** a small, self-contained puzzle, not a game engine; no multiplayer, leaderboards, accounts, analytics or timer pressure.
- **Two leans per mirror (implementer's choice):** a two-sided mirror has only two positions that differ, so a press always changes the beam.
- **One solution per puzzle (implementer's choice):** "fewest possible" then means something, and a test can prove a puzzle is sound.
- **A solved board stops answering (implementer's choice):** a stray second press must not undo it.
- **Its own section, Games (implementer's choice):** a game is not an app for doing a task, and should not lead the Apps section.
- **Position is not kept, progress is (implementer's choice):** a puzzle reopens as it was set.

The implementer's choices are proposals until the owner accepts them.

## Guided review

Review Mode has a plan of three scenarios and six tasks:

1. Solve the first puzzle.
2. Play without a mouse.
3. Come back later.

Prism keeps its progress in this browser; a review does not change it by itself, and playing during a review does.

Findings reach this record by hand. After a review, copy its summary as Markdown, read it with the owner, and add only what was agreed under Iterations, as a dated entry. A finding is one person's observation until then: it is not a verified defect, and it does not change the stage.

## Iterations

### 2027-01-02 Built
- Five puzzles, the rules, the board, keyboard and screen-reader access, both themes, a cover and a review plan.
- Nothing learned from a player yet: nobody outside the project has played it.

## Next action

No decision has been made about Prism's future.

- Owner: agree or replace the success test above.
- Then: one guided review by someone who has not seen it, and the agreed findings added here.
