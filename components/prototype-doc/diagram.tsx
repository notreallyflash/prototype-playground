import type { ReactNode } from "react";

// JetBrains Mono's web files have none of these characters. Any font the
// browser finds instead may be wider than the letters, and none is as tall as
// a row, so lines miss each other. Here each one gets a cell as wide as a
// letter and as tall as the row, and lines and arrowheads are drawn to its
// edges. Nothing depends on the fonts a device has.
const SYMBOLS = /(─+|[\u0370-\u03ff\u2190-\u22ff\u2500-\u25ff])/;

// In a cell 72 wide and 200 tall: a letter is 0.6em, a row 20px at 12px.
const [LEFT, RIGHT, UP, DOWN] = ["M36 100H0", "M36 100H72", "M36 100V0", "M36 100V200"];
const LINES: Record<string, string> = {
  "─": LEFT + RIGHT,
  "│": UP + DOWN,
  "┌": RIGHT + DOWN,
  "┐": LEFT + DOWN,
  "└": RIGHT + UP,
  "┘": LEFT + UP,
  "├": UP + DOWN + RIGHT,
  "┤": UP + DOWN + LEFT,
  "┬": LEFT + RIGHT + DOWN,
  "┴": LEFT + RIGHT + UP,
  "┼": LEFT + RIGHT + UP + DOWN,
};
const ARROWHEADS: Record<string, string> = {
  "►": "M4 64L70 100L4 136Z",
  "◄": "M68 64L2 100L68 136Z",
  "▲": "M36 66L70 134H2Z",
  "▼": "M36 134L2 66H70Z",
};

function Cell({ text }: { text: string }) {
  const line = LINES[text[0]];
  const drawing = line ?? ARROWHEADS[text];
  return (
    <span data-cell className="relative inline-block h-5 text-center align-top" style={{ width: `${text.length}ch` }}>
      {/* The character stays, unseen, so the text can still be copied, searched and read aloud. (inline-flex would add line breaks to a copy.) */}
      <span className={drawing ? "opacity-0" : "-mx-[1ch] [font-family:'Courier_New',monospace]"}>{text}</span>
      {drawing && (
        <svg aria-hidden viewBox="0 0 72 200" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full overflow-visible">
          <path
            d={drawing}
            vectorEffect="non-scaling-stroke"
            className={line ? "fill-none stroke-current" : "fill-current"}
            strokeLinecap="square"
          />
        </svg>
      )}
    </span>
  );
}

/** A code block's text, with its diagram symbols in cells. Rows must be 20px (leading-5). */
export function diagram(text: string): ReactNode[] {
  return text.split(SYMBOLS).map((part, index) => (index % 2 ? <Cell key={index} text={part} /> : part));
}
