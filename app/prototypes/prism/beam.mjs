// Prism's rules, with no React and no DOM: how a beam travels, what turning a
// mirror does, when a puzzle is solved, and what to say when it is not.

/** @import { Board, Heading, Lean, Level, Mirror, Progress, Trace } from "./types" */

/** @type {Record<Heading, [number, number]>} */
const STEP = { E: [1, 0], S: [0, 1], W: [-1, 0], N: [0, -1] };

/** What each lean does to a beam travelling in each direction. */
/** @type {Record<Lean, Record<Heading, Heading>>} */
const TURN = {
  "/": { E: "N", N: "E", W: "S", S: "W" },
  "\\": { E: "S", S: "E", W: "N", N: "W" },
};

const EDGE = { E: "right", S: "bottom", W: "left", N: "top" };

/** The other way a mirror can lean. */
export const turned = (/** @type {Lean} */ lean) => (lean === "/" ? "\\" : "/");

/**
 * A level's text as a board. Mirrors are numbered across each row from the
 * top; the ones that turn come first in `leans` order.
 * @param {Level} level
 * @returns {Board}
 */
export function readLevel(level) {
  const rows = level.rows.length;
  const cols = level.rows[0].length;
  /** @type {Mirror[]} */
  const mirrors = [];
  const lenses = [];
  const blocks = [];
  let source = null;
  let receiver = null;
  level.rows.forEach((row, y) => {
    if (row.length !== cols) throw new Error(`${level.id}: row ${y + 1} is not ${cols} wide`);
    [...row].forEach((mark, x) => {
      if (mark === "S") source = { x, y };
      else if (mark === "R") receiver = { x, y };
      else if (mark === "L") lenses.push({ x, y });
      else if (mark === "#") blocks.push({ x, y });
      else if (mark === "/" || mark === "\\") mirrors.push({ x, y, fixed: false, lean: mark });
      else if (mark === "f" || mark === "b") mirrors.push({ x, y, fixed: true, lean: mark === "f" ? "/" : "\\" });
      else if (mark !== ".") throw new Error(`${level.id}: "${mark}" is not a mark`);
    });
  });
  if (!source || !receiver) throw new Error(`${level.id}: needs a source and a receiver`);
  return { cols, rows, heading: level.heading, source, receiver, lenses, blocks, mirrors };
}

/** How the mirrors that turn lean at the start, in order. */
export const startingLeans = (/** @type {Board} */ board) => board.mirrors.filter((m) => !m.fixed).map((m) => m.lean);

const key = (x, y) => `${x},${y}`;

/**
 * Follows the beam from the source until it reaches the receiver, a block,
 * the edge of the board, or a path it has already taken.
 * @param {Board} board
 * @param {Lean[]} leans how the mirrors that turn lean now
 * @returns {Trace}
 */
export function trace(board, leans) {
  const at = new Map();
  let turning = 0;
  for (const mirror of board.mirrors) at.set(key(mirror.x, mirror.y), mirror.fixed ? mirror.lean : (leans[turning++] ?? mirror.lean));
  const blocks = new Set(board.blocks.map((b) => key(b.x, b.y)));
  const lenses = new Set(board.lenses.map((l) => key(l.x, l.y)));
  const lit = new Set();
  const seen = new Set();
  /** @type {[number, number][]} */
  const points = [[board.source.x + 0.5, board.source.y + 0.5]];
  let { x, y } = board.source;
  let heading = board.heading;

  for (;;) {
    const [dx, dy] = STEP[heading];
    const nx = x + dx;
    const ny = y + dy;
    // The edge of the board: the beam runs off it.
    if (nx < 0 || ny < 0 || nx >= board.cols || ny >= board.rows) {
      points.push([x + 0.5 + dx / 2, y + 0.5 + dy / 2]);
      return { points, lit: [...lit], end: "edge", edge: EDGE[heading], x, y };
    }
    // A block, or the back of the source: it stops at the face.
    if (blocks.has(key(nx, ny)) || (nx === board.source.x && ny === board.source.y)) {
      points.push([x + 0.5 + dx / 2, y + 0.5 + dy / 2]);
      return { points, lit: [...lit], end: "block", x: nx, y: ny };
    }
    x = nx;
    y = ny;
    if (x === board.receiver.x && y === board.receiver.y) {
      points.push([x + 0.5, y + 0.5]);
      return { points, lit: [...lit], end: "receiver", x, y };
    }
    if (lenses.has(key(x, y))) lit.add(key(x, y));
    const lean = at.get(key(x, y));
    if (lean) {
      points.push([x + 0.5, y + 0.5]);
      heading = TURN[lean][heading];
    }
    // A ring of mirrors would never end: stop where the beam repeats itself.
    const step = `${key(x, y)},${heading}`;
    if (seen.has(step)) {
      points.push([x + 0.5, y + 0.5]);
      return { points, lit: [...lit], end: "loop", x, y };
    }
    seen.add(step);
  }
}

/** Solved: the beam reaches the receiver with every lens lit. */
export const isSolved = (/** @type {Board} */ board, /** @type {Trace} */ found) => found.end === "receiver" && found.lit.length === board.lenses.length;

/**
 * What to tell the player about the beam as it is now.
 * @param {Board} board
 * @param {Trace} found
 */
export function describe(board, found) {
  const dark = board.lenses.length - found.lit.length;
  const lenses = dark === 1 ? "1 lens is still dark" : `${dark} lenses are still dark`;
  if (found.end === "receiver") return dark === 0 ? "The beam reaches the receiver." : `The beam reaches the receiver, but ${lenses}.`;
  if (found.end === "edge") return `The beam leaves the board at the ${found.edge}.`;
  if (found.end === "block") return found.x === board.source.x && found.y === board.source.y ? "The beam comes back to the source." : "The beam stops at a block.";
  return "The beam goes round in a ring.";
}

/** Where a mirror is, in words: rows and columns count from 1. */
export const place = (/** @type {{ x: number, y: number }} */ cell) => `row ${cell.y + 1}, column ${cell.x + 1}`;

/**
 * The board in words, for someone who cannot see it.
 * @param {Board} board
 */
export function layout(board) {
  const toward = { E: "right", S: "down", W: "left", N: "up" }[board.heading];
  const parts = [`The source is at ${place(board.source)}, pointing ${toward}.`, `The receiver is at ${place(board.receiver)}.`];
  if (board.lenses.length) parts.push(`${board.lenses.length === 1 ? "A lens is" : "Lenses are"} at ${board.lenses.map(place).join(" and ")}.`);
  if (board.blocks.length) parts.push(`${board.blocks.length === 1 ? "A block is" : "Blocks are"} at ${board.blocks.map(place).join(" and ")}.`);
  const fixed = board.mirrors.filter((m) => m.fixed);
  if (fixed.length) parts.push(`A mirror that does not turn is at ${fixed.map(place).join(" and ")}.`);
  return parts.join(" ");
}

/** @type {Progress} */
export const NO_PROGRESS = { level: 0, best: [] };

/**
 * Whatever is stored, as valid progress: which puzzle is open, and the fewest
 * turns each solved one took (0 for unsolved).
 * @param {unknown} stored
 * @param {number} count how many puzzles there are
 * @returns {Progress}
 */
export function sanitizeProgress(stored, count) {
  if (!stored || typeof stored !== "object") return NO_PROGRESS;
  const { level, best } = /** @type {Record<string, unknown>} */ (stored);
  const turns = (Array.isArray(best) ? best : []).slice(0, count).map((n) => (Number.isInteger(n) && n > 0 && n < 10_000 ? n : 0));
  const open = Number.isInteger(level) && /** @type {number} */ (level) >= 0 && /** @type {number} */ (level) < count ? /** @type {number} */ (level) : 0;
  return { level: open, best: turns };
}

/** A puzzle can be opened once the one before it is solved. */
export const isOpen = (/** @type {Progress} */ progress, /** @type {number} */ index) => index === 0 || (progress.best[index - 1] ?? 0) > 0;

/**
 * Progress after a puzzle is solved in so many turns: the fewest is kept.
 * @param {Progress} progress
 * @param {number} index
 * @param {number} turns
 * @returns {Progress}
 */
export function withSolved(progress, index, turns) {
  const best = Array.from({ length: Math.max(progress.best.length, index + 1) }, (_, i) => progress.best[i] ?? 0);
  best[index] = best[index] > 0 ? Math.min(best[index], turns) : turns;
  return { ...progress, best };
}
