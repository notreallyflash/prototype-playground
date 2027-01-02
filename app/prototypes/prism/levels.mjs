// Prism's five puzzles, drawn as text so they can be read and checked.
//
//   .  empty        #  a block: the beam stops
//   S  the source   R  the receiver
//   L  a lens: the beam must pass through it
//   /  \   a mirror that can be turned, as it leans at the start
//   f  b   a mirror that is fixed: f leans like /, b like \
//
// Every puzzle starts unsolved and has exactly one solution; `par` is the
// fewest turns that reach it. beam.test.mjs tries every position to prove it.

/** @import { Level } from "./types" */

/** @type {Level[]} */
export const LEVELS = [
  {
    id: "one-turn",
    name: "One turn",
    hint: "Press the mirror to turn it. The beam has to reach the receiver.",
    heading: "E",
    par: 1,
    rows: [
      "...R.",
      ".....",
      "S..\\.",
      ".....",
    ],
  },
  {
    id: "two-turns",
    name: "Two turns",
    hint: "A beam keeps going until something turns or stops it.",
    heading: "E",
    par: 2,
    rows: [
      ".....",
      "..\\.R",
      ".....",
      ".....",
      "S.\\..",
    ],
  },
  {
    id: "round-the-block",
    name: "Round the block",
    hint: "Blocks stop the beam. Go round.",
    heading: "E",
    par: 3,
    rows: [
      "S./.#R",
      "......",
      "......",
      "../..\\",
      "......",
    ],
  },
  {
    id: "through-the-lens",
    name: "Through the lens",
    hint: "A lens must be lit on the way. Reaching the receiver is not enough.",
    heading: "E",
    par: 2,
    rows: [
      "......",
      ".\\.L\\.",
      "......",
      "S/../R",
      "......",
      "......",
    ],
  },
  {
    id: "the-long-way",
    name: "The long way",
    hint: "Two lenses, and one mirror that will not turn.",
    heading: "S",
    par: 3,
    rows: [
      "S.\\.b.",
      "......",
      ".#\\RL#",
      "......",
      "/.L.\\.",
      "......",
    ],
  },
];

/** Where progress is kept, in this browser only. */
export const PROGRESS_KEY = "prism:progress";
