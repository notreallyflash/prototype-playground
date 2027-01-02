# Prism

## What It Does

A small puzzle game. A beam of light leaves a source and travels in a straight line; you turn mirrors so that it reaches the receiver. There are five puzzles, each with one solution, played by mouse, touch or keyboard.

## Architecture

```
levels.mjs (five puzzles, as text)
      │ readLevel()
      ▼
   Board (places: source, receiver, mirrors, lenses, blocks)
      │
      │        press a mirror
      │   ┌──────────────────────┐
      ▼   ▼                      │
 prism.tsx: turns of each mirror ─┤
      │ trace()                   │
      ▼                           │
   Trace (the beam's corners,     │
   lit lenses, where it ended)    │
      │                           │
      ├─ board.tsx: one SVG drawing, a button over each mirror
      ├─ describe(): the line under the board
      └─ isSolved() ─► usePersistentState("prism:progress")
                       which puzzle is open, fewest turns each
```

Everything runs in the browser. There is no API, no server state and no timer.

## Frontend / API

- **Rules**: the beam moves one cell at a time. A mirror turns it a quarter; a block stops it; the edge of the board ends it. A lens does nothing to the beam but must be passed through. A puzzle is solved when the beam reaches the receiver with every lens lit.
- **Mirrors**: a mirror leans one of two ways. Pressing it turns it a quarter, which is the other way. One mirror in the last puzzle is fixed: it has squared ends and no button.
- **The line under the board** says where the beam ends now: at the receiver, at a block, off an edge (and which), or that a lens is still dark. It is a status region, so a screen reader hears it after each turn.
- **Solved**: the receiver fills, one ring opens from it, and the line gives the turns taken and the fewest possible. The mirrors stop answering, so a stray press cannot undo a solved board. "Start again" resets the puzzle; "Next puzzle" opens the next and moves focus to its name, so a second Enter does nothing.
- **Order**: a puzzle opens once the one before it is solved. The numbered buttons below go back to any open puzzle; a locked one is dashed and does nothing.
- **State**: `trail:prism:progress` holds `{ level, best }`: the puzzle that is open and the fewest turns each solved puzzle took. The position of the mirrors is not kept: a puzzle always opens as it was set. Anything else found under that key is replaced by a fresh start.
- **Keyboard**: every mirror is a button, reached with Tab in reading order and turned with Enter or Space. There are no shortcuts to learn.
- **Screen readers**: the drawing is hidden; the board is described in words (where the source, receiver, lenses and blocks are), and each mirror's button says its row, its column and which way it leans.
- **Responsive**: one centred column. A board is at most six cells each way, so a cell is 48px wide on a 320px phone. Below `sm:` the two buttons show icons only, with their names kept for screen readers.
- **Motion**: a mirror turns in 220 ms, the beam is redrawn from the source in 320 ms, and the ring opens once. With reduced motion all three are instant.
- **Colour**: Prism has its own violet bench in both themes (`theme.module.css`). Nothing depends on colour alone: a lit lens and a reached receiver are also filled shapes, and the line under the board says it in words.

## Key Dependencies

- `usePersistentState` from `components/control-panel/`, for progress.
- `lucide-react` for three icons. No game engine and no other library.

## Component Tree

```
PrismPrototype (prototype.tsx)
└─ Prism (prism.tsx)
   ├─ puzzle number, name and hint
   ├─ Board (board.tsx)
   │  ├─ svg: grid, blocks, lenses, beam, mirrors, source, receiver
   │  └─ a button over each mirror that turns
   ├─ status line
   ├─ turns, fewest possible, your best
   ├─ Start again, Next puzzle
   └─ the five numbered puzzles
```

## Error Handling

- A level that is badly written (rows of different widths, an unknown mark, no source or receiver) throws when it is read, which fails the unit tests and the build, not a visit.
- A ring of mirrors cannot trap the beam: it stops where it repeats itself, and the line says so.
- Stored progress that is stale or corrupt becomes a fresh start; a puzzle number outside the five becomes the first.
- If the browser refuses storage, the game still plays; progress lasts until the page is closed.

## File Structure

```
app/prototypes/prism/
├─ prototype.tsx        entry point: the page's heading and the game
├─ page.tsx             the internal page
├─ prism.tsx            the game: state, progress, status, buttons
├─ board.tsx            the drawing and the mirrors' buttons
├─ beam.mjs             the rules: trace, solved, words, progress
├─ beam.d.mts           its types
├─ beam.test.mjs        every puzzle has one solution; the rules
├─ levels.mjs           the five puzzles, as text
├─ levels.d.mts         its types
├─ types.ts             shared types
├─ theme.module.css     Prism's colours and motion
├─ metadata.json
├─ HOW_IT_WORKS.md
└─ RECORD.md
```
