"use client";

import { draftKeys, peekDraft, useDraftChanges, writeDraft } from "./draft-store";
import { describeEdit, describeEntry, isRecordTyped, parseKey, readProductDraft, readRecordDraft, recordKey } from "./drafts.mjs";
import { focusRecordForm, Notice, NoticeButton } from "./form-problem";

/**
 * What was typed for this product id before the demo data was reset. The id
 * may be another product now, so it is shown, never applied by itself.
 */
export function LeftoverEntries({ productId, current }: { productId: string; current: { dataSetId: string; sku: string; name: string } | null }) {
  useDraftChanges();
  const left = draftKeys()
    .map((key) => ({ key, parts: parseKey(key) }))
    .filter(({ parts }) => parts && parts.kind !== "category" && parts.id === productId && parts.dataSetId !== current?.dataSetId);
  if (left.length === 0) return null;

  const discard = (key: string) => {
    writeDraft(key, null);
    focusRecordForm();
  };

  return left.map(({ key, parts }) => {
    if (parts?.kind === "edit") {
      const draft = peekDraft(key, readProductDraft);
      const text = draft && describeEdit(draft);
      return text ? (
        <Notice key={key} role="note" message={`Not saved before the demo data was reset, for ${draft.name}: ${text}.`}>
          <NoticeButton quiet onClick={() => discard(key)}>
            Discard
          </NoticeButton>
        </Notice>
      ) : null;
    }
    const draft = peekDraft(key, readRecordDraft);
    if (!draft || !isRecordTyped(draft.form)) return null;
    const target = current && current.sku === draft.sku ? recordKey(current.dataSetId, productId) : null;
    const taken = target ? peekDraft(target, readRecordDraft) : null;
    return (
      <Notice key={key} role="note" message={`Typed for ${draft.name} before the demo data was reset: ${describeEntry(draft.form)}.`}>
        {target && !(taken && isRecordTyped(taken.form)) && (
          <NoticeButton
            onClick={() => {
              writeDraft(target, { ...draft, requestId: null, unanswered: false, saving: false, problem: null });
              discard(key);
            }}
          >
            Use it here
          </NoticeButton>
        )}
        <NoticeButton quiet onClick={() => discard(key)}>
          Discard
        </NoticeButton>
      </Notice>
    );
  });
}
