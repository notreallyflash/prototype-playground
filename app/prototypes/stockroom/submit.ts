"use client";

import { newRequestId, type ApiResult } from "./api-client";
import type { CategoryDraft, NewCategoryDraft, Operation, ProductDraft, RecordDraft } from "./drafts.mjs";
import { peekDraft, updateDraft, writeDraft } from "./draft-store";
import { attemptFor, settle, unrecordedAfter } from "./operations.mjs";

type SendingDraft<I> = (RecordDraft | ProductDraft | NewCategoryDraft | CategoryDraft) & { unsettled: Operation<I>[] };
type Ids = { requestId: string; replaces?: string[] };

/**
 * Sends a draft, and settles its operation when the answer comes, whatever has
 * happened to the draft since. `mine` says whether the draft is still waiting
 * for this very attempt; only then may the caller change it, close its form or
 * move focus. `unknown`: it may have been saved, now or by an earlier try, so
 * the user must not be told that it wasn't. `unrecorded` are earlier unanswered
 * ones this one took the place of: the user must hear they weren't saved.
 */
export async function submitDraft<I, D extends SendingDraft<I>, T>(
  key: string,
  read: (raw: unknown) => D | null,
  draft: D,
  what: { content: string; label: string; input: I; dataSetId: string },
  send: (ids: Ids) => Promise<ApiResult<T>>,
  options: { edit?: boolean } = {},
): Promise<{ result: ApiResult<T>; mine: boolean; unknown: boolean; unrecorded: Operation<I>[] }> {
  const token = newRequestId();
  const attempt = attemptFor(draft.unsettled, what, newRequestId, options);
  writeDraft(key, { ...draft, unsettled: attempt.unsettled, sending: token, problem: null });
  const result = await send({ requestId: attempt.operation.id, ...(attempt.replaces.length > 0 ? { replaces: attempt.replaces } : {}) });
  const error = result.ok ? null : result.error;
  const mine = peekDraft(key, read)?.sending === token;
  updateDraft(key, read, (d) => ({ ...d, unsettled: settle(d.unsettled, attempt, error, options), sending: mine ? null : d.sending }));
  const unknown = settle(attempt.unsettled, attempt, error, options).includes(attempt.operation);
  return { result, mine, unknown, unrecorded: result.ok ? unrecordedAfter(attempt) : [] };
}
