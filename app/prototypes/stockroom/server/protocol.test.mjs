// The whole retry protocol at random: the page's own rules (operations.mjs)
// against the real handlers, over a network that loses requests, loses answers
// and delivers copies much later. Whatever the user was last told about an entry
// must be true of the stock, and stay true. npm run test:units
import assert from "node:assert/strict";
import { test } from "node:test";
import { attemptFor, settle, unrecordedAfter } from "../operations.mjs";
import { recordMovement, resetDemo } from "./handlers.mjs";
import { createStore } from "./store.mjs";

const NOW = Date.UTC(2026, 11, 22, 9);
const LOST = { status: 0, code: "network" };

/** A small repeatable generator (mulberry32). */
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function run(seed, tally) {
  const next = random(seed);
  const pick = (list) => list[Math.floor(next() * list.length)];
  const store = createStore(NOW);
  const id = "p_001";
  let ids = 0;
  const users = [0, 1].map(() => ({ unsettled: [], dataSetId: store.dataSetId, version: store.products.get(id).version }));
  /** What the user was told, by request id: true, recorded; false, not recorded. */
  let told = new Map();
  let late = [];
  let start = store.levels.get(id);
  const byId = () => new Map([...store.requests].filter(([, e]) => e.kind === "movement"));
  const count = () => store.byProduct.get(id).length;
  let base = count();

  const holds = (where) => {
    const recorded = byId();
    assert.equal(recorded.size, count() - base, `seed ${seed}, ${where}: each id recorded once`);
    assert.equal(store.levels.get(id), store.byProduct.get(id).slice(base).reduce((n, m) => n + m.quantity, start), `seed ${seed}, ${where}: level is the sum`);
    assert.ok(store.levels.get(id) >= 0, `seed ${seed}, ${where}: never below zero`);
    for (const [requestId, was] of told) assert.equal(recorded.has(requestId), was, `seed ${seed}, ${where}: ${requestId} was reported as ${was ? "recorded" : "not recorded"}`);
  };

  for (let i = 0; i < 40; i++) {
    const roll = next();
    if (roll < 0.03) {
      resetDemo(store, { body: { dataSetId: store.dataSetId } }, NOW);
      told = new Map();
      base = count();
      start = store.levels.get(id);
    } else if (roll < 0.25 && late.length > 0) {
      const [body] = late.splice(Math.floor(next() * late.length), 1);
      const before = byId().size;
      recordMovement(store, { id, body }, NOW);
      if (byId().size > before) tally.lateRecorded++;
    } else {
      const user = pick(users);
      const level = store.levels.get(id);
      const content = pick([
        { type: "received", reason: "delivery", quantity: pick([7, 8, 20]) },
        { type: "shipped", reason: "order", quantity: pick([5, level + 5]) },
        { type: "adjusted", reason: "stocktake", countedLevel: pick([3, level]) },
      ]);
      // Often the same again: the last one that got no answer.
      const again = user.unsettled.at(-1);
      const input = again && next() < 0.5 ? again.input : content;
      const attempt = attemptFor(user.unsettled, { content: JSON.stringify(input), label: "", input, dataSetId: user.dataSetId }, () => `req-${String(++ids).padStart(8, "0")}`);
      const body = { ...input, requestId: attempt.operation.id, dataSetId: user.dataSetId, ...(attempt.replaces.length > 0 ? { replaces: attempt.replaces } : {}), ...(input.reason === "stocktake" ? { version: user.version } : {}) };
      const fate = next();
      if (fate < 0.55 && next() < 0.7) late.push(body);
      const result = fate < 0.3 ? null : recordMovement(store, { id, body }, NOW);
      const heard = result && fate >= 0.55;
      const error = !heard ? LOST : result.body.error ? { status: result.status, code: result.body.error.code } : null;
      user.unsettled = settle(attempt.unsettled, attempt, error);
      if (heard) {
        const { code } = error ?? {};
        if (!error) {
          told.set(attempt.operation.id, true);
          for (const o of unrecordedAfter(attempt)) {
            told.set(o.id, false);
            tally.unrecorded++;
          }
        } else if (code !== "data_reset") {
          told.set(attempt.operation.id, false);
          tally[code] = (tally[code] ?? 0) + 1;
        }
        user.dataSetId = store.dataSetId;
        user.version = store.products.get(id).version;
      }
    }
    holds(`step ${i}`);
  }
  // Everything still on its way arrives at last.
  for (const body of late) recordMovement(store, { id, body }, NOW);
  holds("the end");
}

test("what the user is told about an entry stays true, whatever is lost or late", () => {
  const tally = { lateRecorded: 0, unrecorded: 0 };
  for (let seed = 1; seed <= 1500; seed++) run(seed, tally);
  // The cases that matter did come up.
  for (const kind of ["lateRecorded", "unrecorded", "already_recorded", "insufficient_stock", "version_conflict", "refused"]) assert.ok(tally[kind] > 20, `${kind}: ${tally[kind]}`);
});
