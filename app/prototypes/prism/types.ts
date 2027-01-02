/** The four ways a beam can travel. */
export type Heading = "E" | "S" | "W" | "N";

/** The two ways a mirror can lean. */
export type Lean = "/" | "\\";

export type Cell = { x: number; y: number };

/** A puzzle as it is written in levels.mjs. */
export type Level = {
  id: string;
  name: string;
  /** One line shown above the board. */
  hint: string;
  /** The way the source points. */
  heading: Heading;
  /** The fewest turns that solve it. */
  par: number;
  rows: string[];
};

export type Mirror = Cell & { fixed: boolean; lean: Lean };

/** A puzzle read into places. */
export type Board = {
  cols: number;
  rows: number;
  heading: Heading;
  source: Cell;
  receiver: Cell;
  lenses: Cell[];
  blocks: Cell[];
  mirrors: Mirror[];
};

/** Where the beam went, and where it ended. */
export type Trace = {
  /** Corners of the beam, in cells: 0.5 is the middle of the first. */
  points: [number, number][];
  /** The lenses it passed through, as "x,y". */
  lit: string[];
  end: "receiver" | "edge" | "block" | "loop";
  edge?: string;
  x: number;
  y: number;
};

/** What is kept between visits. */
export type Progress = {
  /** The puzzle that is open. */
  level: number;
  /** The fewest turns each puzzle was solved in; 0 for unsolved. */
  best: number[];
};
