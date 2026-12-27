// @ts-check
// Every change sent to the server (a movement, a new product or category, an
// edit, a rename), kept apart from the form it was typed in. When no answer
// comes, or one that can't be read, nobody knows whether it was saved, so its id
// is kept until the server itself settles it:
// - sent again with the same content, it goes under the same id (a retry);
// - other content gets an id of its own and names the ones it replaces, so the
//   server either says what was already saved or makes sure it never will be.
// A refusal settles it: the server retires a refused id, so no late copy can be
// saved, and trying again is a new operation.
// Edits differ in one way: only the latest matters. Going back to what an earlier
// one said is a new edit, not a retry, and any decision about the latest settles
// the ones before it.
import { LIMITS } from "./data.mjs";
import { isFinal, isUnanswered } from "./outcome.mjs";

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
 * @param {{ edit?: boolean }} [options]
 * @returns {Attempt<I>}
 */
export function attemptFor(unsettled, what, newId, { edit = false } = {}) {
  // A reset forgets every request, and refuses the ones made before it.
  const open = unsettled.filter((o) => o.dataSetId === what.dataSetId);
  const earlier = (edit ? open.slice(-1) : open).find((o) => o.content === what.content);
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
 * @param {{ edit?: boolean }} [options]
 * @returns {Operation<I>[]}
 */
export function settle(unsettled, { operation, retry, replaces }, error, { edit = false } = {}) {
  const without = (/** @type {readonly string[]} */ ids) => unsettled.filter((o) => !ids.includes(o.id));
  if (error === null || error.code === "already_recorded" || error.code === "data_reset") return without([operation.id, ...replaces]);
  if (isUnanswered(error)) return [...unsettled];
  // Turned away before it reached the data (signed out, say): an earlier try is as unknown as it was.
  if (retry && !isFinal(error)) return [...unsettled];
  return without(edit && (error.status === 404 || error.status === 409) ? [operation.id, ...replaces] : [operation.id]);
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
