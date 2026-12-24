"use client";

import { newRequestId, type ApiResult } from "./api-client";
import type { NewCategoryDraft, Operation, ProductDraft, RecordDraft } from "./drafts.mjs";
import { peekDraft, updateDraft, writeDraft } from "./draft-store";
import { attemptFor, settle, unrecordedAfter } from "./operations.mjs";

type CreatingDraft<I> = (RecordDraft | ProductDraft | NewCategoryDraft) & { unsettled: Operation<I>[] };
type Ids = { requestId: string; replaces?: string[] };

/**
 * Sends a draft that creates something, and settles its operation when the
 * answer comes, whatever has happened to the draft since. `mine` says whether
 * the draft is still waiting for this very attempt; only then may the caller
 * change it, close its form or move focus. `unrecorded` are earlier unanswered
 * ones this one took the place of: the user must hear they weren't saved.
 */
export async function submitDraft<I, D extends CreatingDraft<I>, T>(
  key: string,
  read: (raw: unknown) => D | null,
  draft: D,
  what: { content: string; label: string; input: I; dataSetId: string },
  send: (ids: Ids) => Promise<ApiResult<T>>,
): Promise<{ result: ApiResult<T>; mine: boolean; unrecorded: Operation<I>[] }> {
  const token = newRequestId();
  const attempt = attemptFor(draft.unsettled, what, newRequestId);
  writeDraft(key, { ...draft, unsettled: attempt.unsettled, sending: token, problem: null });
  const result = await send({ requestId: attempt.operation.id, ...(attempt.replaces.length > 0 ? { replaces: attempt.replaces } : {}) });
  const mine = peekDraft(key, read)?.sending === token;
  updateDraft(key, read, (d) => ({ ...d, unsettled: settle(d.unsettled, attempt, result.ok ? null : result.error), sending: mine ? null : d.sending }));
  return { result, mine, unrecorded: result.ok ? unrecordedAfter(attempt) : [] };
}
