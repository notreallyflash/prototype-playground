// @ts-check
// Requests that create something (a movement, a product, a category), kept
// apart from the form they were typed in. When no answer comes, nobody knows
// whether one was saved, so its id is kept until that is settled:
// - sent again with the same content, it goes under the same id (a retry);
// - other content gets an id of its own and names the ones it replaces, so the
//   server either says what was already saved or makes sure it never will be.
// A refusal settles it: the server retires a refused id, so no late copy can be
// saved, and trying again is a new operation.
import { LIMITS } from "./data.mjs";
import { isUnanswered } from "./drafts.mjs";

/**
 * @template I
 * @typedef {{ id: string, content: string, label: string, input: I, dataSetId: string }} Operation
 * content: what is sent, as JSON; label and input: to show it and put it back
 */
/**
 * @template I
 * @typedef {{ operation: Operation<I>, retry: boolean, replaces: string[], unsettled: Operation<I>[] }} Attempt
 */

/**
 * The next attempt, given what is still unsettled.
 * @template I
 * @param {readonly Operation<I>[]} unsettled
 * @param {{ content: string, label: string, input: I, dataSetId: string }} what
 * @param {() => string} newId
 * @returns {Attempt<I>}
 */
export function attemptFor(unsettled, what, newId) {
  // A reset forgets every request, and refuses the ones made before it.
  const open = unsettled.filter((o) => o.dataSetId === what.dataSetId);
  const earlier = open.find((o) => o.content === what.content);
  const operation = earlier ?? { id: newId(), ...what };
  const others = open.filter((o) => o !== earlier);
  return { operation, retry: earlier !== undefined, replaces: others.slice(-LIMITS.maxReplaces).map((o) => o.id), unsettled: [...others, operation] };
}

/**
 * What is still unsettled once an answer to an attempt has come.
 * @template I
 * @param {readonly Operation<I>[]} unsettled
 * @param {Attempt<I>} attempt
 * @param {{ status: number, code: string } | null} error  null when it was saved
 * @returns {Operation<I>[]}
 */
export function settle(unsettled, { operation, retry, replaces }, error) {
  const without = (/** @type {readonly string[]} */ ids) => unsettled.filter((o) => !ids.includes(o.id));
  if (error === null || error.code === "already_recorded" || error.code === "data_reset") return without([operation.id, ...replaces]);
  if (isUnanswered(error)) return [...unsettled];
  // Refused before it reached the data (signed out, say): an earlier try is as unknown as it was.
  if (retry && (error.code === "unknown" || ![400, 404, 409, 503].includes(error.status))) return [...unsettled];
  return without([operation.id]);
}

/**
 * The one to tell the user about: the latest, as it replaced the others.
 * @template I
 * @param {readonly Operation<I>[]} unsettled
 * @param {string} dataSetId
 */
export const unansweredIn = (unsettled, dataSetId) => unsettled.filter((o) => o.dataSetId === dataSetId).at(-1) ?? null;

/**
 * Once an attempt is saved: the unanswered ones it replaced, now known never to
 * have been. Nobody else can tell the user that.
 * @template I
 * @param {Attempt<I>} attempt
 * @returns {Operation<I>[]}
 */
export const unrecordedAfter = ({ unsettled, replaces }) => unsettled.filter((o) => replaces.includes(o.id));
