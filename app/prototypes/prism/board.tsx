import { cn } from "@/lib/utils";
import { layout, place } from "./beam.mjs";
import styles from "./theme.module.css";
import type { Board as BoardType, Cell, Heading, Trace } from "./types";

/** One cell is ten units across in the drawing. */
const U = 10;
const NOZZLE: Record<Heading, [number, number]> = { E: [1, 0], S: [0, 1], W: [-1, 0], N: [0, -1] };
const at = (cell: Cell) => `translate(${cell.x * U} ${cell.y * U})`;

type BoardProps = {
  board: BoardType;
  /** Quarter turns of each mirror that turns, in order: even leans like /, odd like \. */
  turns: number[];
  found: Trace;
  solved: boolean;
  onTurn: (index: number) => void;
};

/**
 * The bench: one drawing of everything on it, and over each mirror that
 * turns, a button the size of its cell. The drawing is decoration for a
 * screen reader, which gets the board in words and each mirror by its place.
 */
export function Board({ board, turns, found, solved, onTurn }: BoardProps) {
  const lit = new Set(found.lit);
  const reached = found.end === "receiver";
  const path = found.points.map(([x, y]) => `${x * U},${y * U}`).join(" ");
  const [endX, endY] = found.points[found.points.length - 1];
  const turning = board.mirrors.filter((mirror) => !mirror.fixed);
  const fixed = board.mirrors.filter((mirror) => mirror.fixed);
  const [nx, ny] = NOZZLE[board.heading];

  return (
    <div
      role="group"
      aria-label="Board"
      aria-describedby="prism-layout"
      data-prism-board
      className={cn(styles.bench, "relative mx-auto w-full overflow-hidden rounded-2xl border")}
      style={{ maxWidth: `${board.cols * 4.5}rem`, aspectRatio: `${board.cols} / ${board.rows}` }}
    >
      <p id="prism-layout" className="sr-only">
        {layout(board)}
      </p>
      <svg viewBox={`0 0 ${board.cols * U} ${board.rows * U}`} aria-hidden="true" focusable="false" className="absolute inset-0 size-full">
        <path
          className={styles.grid}
          strokeWidth="0.15"
          fill="none"
          d={[
            ...Array.from({ length: board.cols - 1 }, (_, i) => `M${(i + 1) * U} 0V${board.rows * U}`),
            ...Array.from({ length: board.rows - 1 }, (_, i) => `M0 ${(i + 1) * U}H${board.cols * U}`),
          ].join("")}
        />
        {board.blocks.map((block) => (
          <rect key={place(block)} className={styles.block} x={block.x * U + 1.2} y={block.y * U + 1.2} width="7.6" height="7.6" rx="1.6" />
        ))}
        {board.lenses.map((lens) => (
          <path
            key={place(lens)}
            data-lens={lit.has(`${lens.x},${lens.y}`) ? "lit" : "dark"}
            transform={at(lens)}
            d="M5 1.9L8.1 5L5 8.1L1.9 5Z"
            strokeWidth="0.6"
            strokeLinejoin="round"
            className={lit.has(`${lens.x},${lens.y}`) ? styles.lit : cn(styles.piece, styles.hollow)}
          />
        ))}

        {/* The beam, drawn again whenever its path changes. */}
        <g key={path} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polyline className={styles.glow} strokeWidth="2.4" points={path} />
          <polyline data-beam={found.end} className={cn(styles.beam, styles.drawn)} strokeWidth="0.75" pathLength="1" points={path} />
        </g>
        {(found.end === "block" || found.end === "loop") && <circle className={cn(styles.beam, styles.hollow)} strokeWidth="0.5" cx={endX * U} cy={endY * U} r="0.9" />}

        {fixed.map((mirror) => (
          <g key={place(mirror)} transform={`${at(mirror)} rotate(${mirror.lean === "/" ? 0 : 90} 5 5)`}>
            <path className={styles.fixed} d="M2.4 7.6L7.6 2.4" strokeWidth="1.1" strokeLinecap="round" fill="none" />
            <path className={styles.fixedFill} d="M1.3 7.3h1.4v1.4H1.3Z M7.3 1.3h1.4v1.4H7.3Z" />
          </g>
        ))}
        {turning.map((mirror, index) => (
          <g key={place(mirror)} transform={at(mirror)}>
            <path
              data-mirror={index}
              className={cn(styles.piece, styles.mirror)}
              style={{ transform: `rotate(${turns[index] * 90}deg)` }}
              d="M2.2 7.8L7.8 2.2"
              strokeWidth="1.15"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        ))}

        <g transform={at(board.source)}>
          <rect className={styles.pieceFill} x={5 + nx * 2.6 - 1} y={5 + ny * 2.6 - 1} width="2" height="2" rx="0.4" />
          <circle className={styles.pieceFill} cx="5" cy="5" r="2.7" />
          <circle className={styles.beamFill} cx="5" cy="5" r="1.05" />
        </g>
        <g transform={at(board.receiver)} data-receiver={solved ? "solved" : reached ? "reached" : "dark"}>
          {solved && <circle className={styles.ring} cx="5" cy="5" r="3.1" strokeWidth="0.5" />}
          <circle className={cn(styles.piece, styles.hollow)} cx="5" cy="5" r="3.1" strokeWidth="0.7" />
          <circle className={reached ? styles.beamFill : cn(styles.piece, styles.hollow)} cx="5" cy="5" r="1.5" strokeWidth="0.5" />
        </g>
      </svg>

      <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${board.cols}, 1fr)`, gridTemplateRows: `repeat(${board.rows}, 1fr)` }}>
        {turning.map((mirror, index) => (
          <button
            key={place(mirror)}
            type="button"
            aria-label={`Mirror, ${place(mirror)}, leaning ${turns[index] % 2 === 0 ? "up to the right" : "down to the right"}`}
            aria-disabled={solved || undefined}
            onClick={() => onTurn(index)}
            style={{ gridColumn: mirror.x + 1, gridRow: mirror.y + 1 }}
            className={cn(
              "rounded-xl -outline-offset-4 transition-colors",
              solved ? "cursor-default" : "cursor-pointer hover:bg-foreground/8 active:bg-foreground/14",
            )}
          />
        ))}
      </div>
    </div>
  );
}
