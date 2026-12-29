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
 * @typedef {{ id: string, content: string, label: string, input: I, dataSetId: string, version?: number, tries?: number }} Operation
 * content: what is sent, as JSON; label and input: to show it and put it back;
 * version: the latest one an edit was sent for, as no copy of it can be saved over a later one;
 * tries: how often it was sent, as an answer to one copy may not speak for the next
 */
/**
 * @template I
 * @typedef {{ operation: Operation<I>, retry: boolean, replaces: string[], unsettled: Operation<I>[] }} Attempt
 */

/**
 * The next attempt, given what is still unsettled.
 * @template I
 * @param {readonly Operation<I>[]} unsettled
 * @param {{ content: string, label: string, input: I, dataSetId: string, version?: number }} what
 * @param {() => string} newId
 * @param {{ edit?: boolean }} [options]
 * @returns {Attempt<I>}
 */
export function attemptFor(unsettled, what, newId, { edit = false } = {}) {
  // A reset forgets every request, and refuses the ones made before it.
  const open = unsettled.filter((o) => o.dataSetId === what.dataSetId);
  const earlier = (edit ? open.slice(-1) : open).find((o) => o.content === what.content);
  const versions = [earlier?.version, what.version].filter((v) => v !== undefined);
  const operation = { ...(earlier ?? { id: newId() }), ...what, ...(versions.length > 0 ? { version: Math.max(...versions) } : {}), tries: (earlier?.tries ?? 0) + 1 };
  const others = open.filter((o) => o !== earlier);
  return { operation, retry: earlier !== undefined, replaces: others.slice(-LIMITS.maxReplaces).map((o) => o.id), unsettled: [...others, operation] };
}

/**
 * What is still unsettled once an answer to an attempt has come.
 * @template I
 * @param {readonly Operation<I>[]} unsettled
 * @param {Attempt<I>} attempt
 * @param {{ status: number, code: string } | null} error  null when it was saved
 * @param {{ edit?: boolean, recorded?: readonly string[] }} [options]
 *   recorded: the ids the server said were recorded, the one its answer is about first
 * @returns {Operation<I>[]}
 */
export function settle(unsettled, { operation, retry, replaces }, error, { edit = false, recorded = [] } = {}) {
  const without = (/** @type {readonly string[]} */ ids) => unsettled.filter((o) => !ids.includes(o.id));
  if (error === null || error.code === "already_recorded" || error.code === "data_reset") {
    // Another one that was recorded as well hasn't been told to the user yet: it waits for its turn.
    const untold = edit ? [] : recorded.slice(1);
    return without([operation.id, ...replaces].filter((id) => !untold.includes(id)));
  }
  if (isUnanswered(error)) return [...unsettled];
  // Turned away before it reached the data (signed out, say): an earlier try is as unknown as it was.
  // The same if it has been sent again meanwhile.
  const again = unsettled.some((o) => o.id === operation.id && (o.tries ?? 0) > (operation.tries ?? 0));
  if ((retry || again) && !isFinal(error)) return [...unsettled];
  return without(edit && (error.status === 404 || error.status === 409) ? [operation.id, ...replaces] : [operation.id]);
}

/**
 * What a failed attempt says about its own operation, given what is still
 * unsettled now and not when it was sent: "unknown" if it may have been saved;
 * "told" if there is nothing to add, because another answer has settled it, or
 * because it is being sent again and that copy will say.
 * @template I
 * @param {readonly Operation<I>[]} unsettled  before this answer
 * @param {Attempt<I>} attempt
 * @param {{ status: number, code: string } | null} error
 * @param {{ edit?: boolean, recorded?: readonly string[], settled?: boolean, sending?: boolean }} [options]
 *   settled: another answer has settled it; sending: something else is being sent now
 */
export function reportOn(unsettled, attempt, error, { settled = false, sending = false, ...options } = {}) {
  if (error === null || settled) return { unknown: false, told: error !== null };
  const now = unsettled.find((o) => o.id === attempt.operation.id);
  const unknown = settle(unsettled, attempt, error, options).some((o) => o.id === attempt.operation.id);
  const again = (now?.tries ?? 0) > (attempt.operation.tries ?? 0);
  return { unknown, told: unknown && again && sending };
}

/**
 * The one to tell the user about: the latest, as it replaced the others.
 * @template I
 * @param {readonly Operation<I>[]} unsettled
 * @param {string} dataSetId
 */
export const unansweredIn = (unsettled, dataSetId) => unsettled.filter((o) => o.dataSetId === dataSetId).at(-1) ?? null;

/**
 * Once the server has said what became of an attempt: the unanswered ones it
 * replaced that were never saved and, from now on, never will be. That goes for
 * an attempt that was saved, and as much for one refused because an earlier one
 * had been. Nobody else can tell the user.
 * @template I
 * @param {Attempt<I>} attempt
 * @param {readonly string[]} [recorded]  the ids the server said were recorded
 * @returns {Operation<I>[]}
 */
export const unrecordedAfter = ({ unsettled, replaces }, recorded = []) => unsettled.filter((o) => replaces.includes(o.id) && !recorded.includes(o.id));
