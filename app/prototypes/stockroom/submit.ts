"use client";

import { newRequestId, type ApiResult } from "./api-client";
import type { CategoryDraft, NewCategoryDraft, Operation, ProductDraft, RecordDraft } from "./drafts.mjs";
import { peekDraft, updateDraft, writeDraft } from "./draft-store";
import { attemptFor, reportOn, settle, unrecordedAfter } from "./operations.mjs";

type SendingDraft<I> = (RecordDraft | ProductDraft | NewCategoryDraft | CategoryDraft) & { unsettled: Operation<I>[] };
/** What the user has already heard, or is about to: that it was saved, or something else. */
export type Told = "saved" | "settled" | null;
type Ids = { requestId: string; replaces?: string[] };

/** What answers on this page have settled, by id. An older answer about one may still be on its way. */
const settled = new Map<string, "saved" | "settled">();

/**
 * Sends a draft, and settles its operation when the answer comes, whatever has
 * happened to the draft since. `mine` says whether the draft is still waiting
 * for this very attempt; only then may the caller change it, close its form or
 * move focus. `unknown`: it may have been saved, now or by an earlier try, so
 * the user must not be told that it wasn't. `told`: another answer has settled
 * it already, or another copy of it is still being sent and will: this one has
 * nothing to add, and "may have been saved" would be false. `unrecorded` are earlier unanswered
 * ones that turned out never to have been saved. They go into the draft as
 * `missed` in the same write that settles them, whoever the draft belongs to by
 * now, so the news can't be lost in between. An edit has none: only its latest
 * version was wanted.
 */
export async function submitDraft<I, D extends SendingDraft<I>, T>(
  key: string,
  read: (raw: unknown) => D | null,
  draft: D,
  what: { content: string; label: string; input: I; dataSetId: string; version?: number },
  send: (ids: Ids) => Promise<ApiResult<T>>,
  options: { edit?: boolean } = {},
): Promise<{ result: ApiResult<T>; mine: boolean; unknown: boolean; told: Told; unrecorded: Operation<I>[] }> {
  const token = newRequestId();
  const attempt = attemptFor(draft.unsettled, what, newRequestId, options);
  writeDraft(key, { ...draft, unsettled: attempt.unsettled, sending: token, problem: null });
  const result = await send({ requestId: attempt.operation.id, ...(attempt.replaces.length > 0 ? { replaces: attempt.replaces } : {}) });
  const error = result.ok ? null : result.error;
  const mine = peekDraft(key, read)?.sending === token;
  const recorded = (result.ok ? (result.data as { recorded?: string[] }).recorded : result.error.recorded) ?? [];
  const said = { ...options, recorded };
  const decided = result.ok || result.error.code === "already_recorded";
  // One that another answer has settled meanwhile has been told already.
  const draftNow = peekDraft(key, read);
  const open = draftNow?.unsettled.map((o) => o.id) ?? [];
  const unrecorded = decided && !options.edit ? unrecordedAfter(attempt, recorded).filter((o) => open.includes(o.id)) : [];
  const missed = unrecorded.map(({ id, label, input, dataSetId }) => ({ id, label, input, dataSetId }));
  updateDraft(key, read, (d) => ({
    ...d,
    unsettled: settle(d.unsettled, attempt, error, said),
    ...("missed" in d ? { missed: [...d.missed, ...missed] } : {}),
    sending: mine ? null : d.sending,
  }));
  const before = draftNow?.unsettled ?? attempt.unsettled;
  const earlier = settled.get(attempt.operation.id);
  const { unknown, told } = reportOn(before, attempt, error, { ...said, settled: earlier !== undefined, sending: !mine && !!draftNow?.sending });
  const after = settle(before, attempt, error, said);
  for (const { id } of before) {
    const wasSaved = recorded.includes(id) || (result.ok && id === attempt.operation.id);
    if (!after.some((o) => o.id === id)) settled.set(id, wasSaved ? "saved" : "settled");
  }
  return { result, mine, unknown, told: told ? (earlier ?? "settled") : null, unrecorded };
}
