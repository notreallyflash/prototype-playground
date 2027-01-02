import assert from "node:assert/strict";
import { test } from "node:test";
import { describe, isOpen, isSolved, layout, NO_PROGRESS, readLevel, sanitizeProgress, startingLeans, trace, turned, withSolved } from "./beam.mjs";
import { LEVELS } from "./levels.mjs";

/** Every way the turning mirrors can lean, with how many turns from the start each takes. */
function* positions(start) {
  for (let bits = 0; bits < 2 ** start.length; bits++) {
    const leans = start.map((lean, i) => ((bits >> i) & 1 ? turned(lean) : lean));
    yield { leans, turns: bits.toString(2).replaceAll("0", "").length };
  }
}

test("there are five puzzles, each with its own id, name and hint", () => {
  assert.equal(LEVELS.length, 5);
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, 5);
  for (const level of LEVELS) assert.ok(level.name && level.hint, level.id);
});

for (const level of LEVELS) {
  test(`${level.id}: starts unsolved, has exactly one solution, and par is its fewest turns`, () => {
    const board = readLevel(level);
    const start = startingLeans(board);
    assert.equal(isSolved(board, trace(board, start)), false, "it starts unsolved");
    const solutions = [...positions(start)].filter(({ leans }) => isSolved(board, trace(board, leans)));
    assert.equal(solutions.length, 1, `solutions: ${solutions.length}`);
    assert.equal(solutions[0].turns, level.par);
  });

  test(`${level.id}: fits a phone, and every position ends with something to say`, () => {
    const board = readLevel(level);
    assert.ok(board.cols <= 6 && board.rows <= 6, "at most six cells each way, so a cell stays 44px wide at 320px");
    assert.match(layout(board), /^The source is at row \d, column \d, pointing (right|down|left|up)\. The receiver is at /);
    for (const { leans } of positions(startingLeans(board))) {
      const found = trace(board, leans);
      assert.ok(["receiver", "edge", "block", "loop"].includes(found.end));
      assert.ok(found.points.length >= 2);
      assert.match(describe(board, found), /^The beam /);
    }
  });
}

test("a mirror turns a beam the way it leans", () => {
  const board = readLevel({ id: "t", name: "t", hint: "t", heading: "E", par: 1, rows: ["...R.", ".....", "S../."] });
  const up = trace(board, ["/"]);
  assert.equal(up.end, "receiver");
  assert.deepEqual(up.points, [[0.5, 2.5], [3.5, 2.5], [3.5, 0.5]]);
  const down = trace(board, ["\\"]);
  assert.deepEqual([down.end, down.edge], ["edge", "bottom"]);
  assert.deepEqual(down.points.at(-1), [3.5, 3]);
});

test("a block stops the beam at its face, and the source's own back does too", () => {
  const blocked = readLevel({ id: "t", name: "t", hint: "t", heading: "E", par: 0, rows: ["S.#R"] });
  const found = trace(blocked, []);
  assert.deepEqual([found.end, found.x, found.points.at(-1)], ["block", 2, [2, 0.5]]);
  assert.equal(describe(blocked, found), "The beam stops at a block.");
  const back = readLevel({ id: "t", name: "t", hint: "t", heading: "E", par: 0, rows: ["S.f", "R.."] });
  assert.equal(describe(back, trace(back, [])), "The beam leaves the board at the top.");
});

test("a lens is lit only when the beam passes through it, and reaching the receiver without it is not solved", () => {
  const board = readLevel(LEVELS[3]);
  // Straight up the first column and along the top row misses the lens.
  const lit = [...positions(startingLeans(board))].map(({ leans }) => trace(board, leans));
  assert.ok(lit.some((found) => found.lit.length === 1));
  const unlit = { points: [[0, 0], [1, 1]], lit: [], end: "receiver", x: 0, y: 0 };
  assert.equal(isSolved(board, unlit), false);
  assert.equal(describe(board, unlit), "The beam reaches the receiver, but 1 lens is still dark.");
});

test("a ring of mirrors ends the beam instead of running for ever", () => {
  const ring = readLevel({ id: "t", name: "t", hint: "t", heading: "E", par: 0, rows: ["S.f.b", ".....", "..b.f", "R...."] });
  const found = trace(ring, []);
  assert.ok(["loop", "edge", "block", "receiver"].includes(found.end));
  const closed = readLevel({ id: "t", name: "t", hint: "t", heading: "S", par: 0, rows: ["fSb", "...", "b.f", "R.."] });
  assert.ok(trace(closed, []).points.length < 50);
});

test("a level that is badly written is refused", () => {
  assert.throws(() => readLevel({ id: "t", name: "t", hint: "t", heading: "E", par: 0, rows: ["S..", "R."] }), /not 3 wide/);
  assert.throws(() => readLevel({ id: "t", name: "t", hint: "t", heading: "E", par: 0, rows: ["S.x"] }), /not a mark/);
  assert.throws(() => readLevel({ id: "t", name: "t", hint: "t", heading: "E", par: 0, rows: ["S.."] }), /source and a receiver/);
});

test("progress: anything stored becomes valid, the fewest turns are kept, and puzzles open in order", () => {
  for (const junk of [null, undefined, "x", 4, [], { level: "2" }, { level: 9, best: "no" }, { level: -1, best: [1, -3, 2.5, "4", 99999] }]) {
    const progress = sanitizeProgress(junk, 5);
    assert.ok(progress.level >= 0 && progress.level < 5);
    assert.ok(progress.best.every((n) => Number.isInteger(n) && n >= 0));
  }
  assert.deepEqual(sanitizeProgress({ level: 2, best: [1, 4, 0, 7, 2, 9, 9] }, 5), { level: 2, best: [1, 4, 0, 7, 2] });
  let progress = withSolved(NO_PROGRESS, 0, 3);
  assert.deepEqual(progress.best, [3]);
  progress = withSolved(progress, 0, 5);
  assert.deepEqual(progress.best, [3]);
  progress = withSolved(progress, 0, 1);
  assert.deepEqual(progress.best, [1]);
  assert.deepEqual([0, 1, 2].map((i) => isOpen(progress, i)), [true, true, false]);
  assert.deepEqual(withSolved(NO_PROGRESS, 2, 4).best, [0, 0, 4]);
  assert.deepEqual(NO_PROGRESS, { level: 0, best: [] });
});
