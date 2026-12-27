"use client";

import { draftKeys, peekDraft, useDraftChanges, writeDraft } from "./draft-store";
import { describeEdit, describeEntry, isRecordTyped, parseKey, readProductDraft, readRecordDraft, recordKey, type RecordDraft } from "./drafts.mjs";
import { focusHeading, focusSheet, Notice, NoticeButton } from "./form-problem";
import { unknownBasis } from "./record.mjs";

/**
 * Nothing in the form would be lost by putting other text in it: nothing typed,
 * nothing being sent, and nothing it still has to tell the user.
 */
const isFree = (draft: RecordDraft | null) => !draft || (!isRecordTyped(draft.form) && !draft.sending && draft.missed.length === 0 && (!draft.problem || draft.problem.kind === "fields"));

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
    focusSheet();
    writeDraft(key, null);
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
        {target && isFree(taken) && (
          <NoticeButton
            onClick={() => {
              // Only the text moves. What this product still waits to hear about stays, under its own id.
              const now = peekDraft(target, readRecordDraft);
              const moved = peekDraft(key, readRecordDraft);
              if (!moved || !isFree(now)) return;
              // A count was of the old data, so it has to be confirmed against this.
              const form = moved.form.basis ? { ...moved.form, basis: unknownBasis(moved.form.basis.level) } : moved.form;
              writeDraft(target, { ...moved, form, unsettled: now?.unsettled ?? [], missed: [], sending: null, problem: null, kept: false });
              focusHeading();
              writeDraft(key, null);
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
