"use client";

import { draftKeys, peekDraft, useDraftChanges } from "./draft-store";
import { NEW_CATEGORY_KEY, NEW_PRODUCT_KEY, parseKey, readNewCategory, readProductDraft, readRecordDraft, type Missed } from "./drafts.mjs";
import { focusHeading, Notice, NoticeButton } from "./form-problem";

type MissedEntriesProps<I> = {
  entries: Missed<I>[];
  /** What didn't happen to them: "Not recorded: … It won't be counted now." */
  said: "recorded" | "added";
  /** Undefined while the form holds something it would replace. */
  onPutBack?: (entry: Missed<I>) => void;
  onDismiss: (entry: Missed<I>) => void;
};

/**
 * Unanswered entries that turned out never to have been saved. Only here can
 * the user hear it, so each stays until it is put back or dismissed.
 */
export function MissedEntries<I>({ entries, said, onPutBack, onDismiss }: MissedEntriesProps<I>) {
  return entries.map((entry) => (
    <Notice key={entry.id} role="alert" message={`Not ${said}: ${entry.label}.${said === "recorded" ? " It won't be counted now." : ""}`}>
      {onPutBack && (
        <NoticeButton
          onClick={() => {
            focusHeading();
            onPutBack(entry);
          }}
        >
          Put it back
        </NoticeButton>
      )}
      <NoticeButton
        quiet
        onClick={() => {
          focusHeading();
          onDismiss(entry);
        }}
      >
        Dismiss
      </NoticeButton>
    </Notice>
  ));
}

const labelsOf = (missed: Missed<unknown>[]) => missed.map((m) => m.label).join(", ");

type MissedNoticesProps = { dataSetId: string; onProduct: (id: string) => void; onAdd: () => void; onCategories: () => void };

/** The same news on the page, as after a reload the sheet it belongs to is closed. */
export function MissedNotices({ dataSetId, onProduct, onAdd, onCategories }: MissedNoticesProps) {
  useDraftChanges();
  const news = draftKeys().flatMap((key) => {
    if (key === NEW_PRODUCT_KEY) return { key, text: "Not added", missed: peekDraft(key, readProductDraft)?.missed ?? [], left: null, show: onAdd };
    if (key === NEW_CATEGORY_KEY) return { key, text: "Categories not added", missed: peekDraft(key, readNewCategory)?.missed ?? [], left: null, show: onCategories };
    const parts = parseKey(key);
    if (parts?.kind !== "record" || parts.dataSetId !== dataSetId) return [];
    const draft = peekDraft(key, readRecordDraft);
    // Recorded as the page was being left for the sign-in page: the form says so, and may be closed.
    const left = draft?.problem?.kind === "already" && draft.problem.left ? draft.problem.message : null;
    return { key, text: `Not recorded for ${draft?.name}`, missed: draft?.missed ?? [], left, show: () => onProduct(parts.id) };
  });
  return news.flatMap(({ key, text, missed, left, show }) => [
    ...(missed.length > 0
      ? [
          <Notice key={key} role="note" message={`${text}: ${labelsOf(missed)}.`}>
            <NoticeButton onClick={show}>Show</NoticeButton>
          </Notice>,
        ]
      : []),
    ...(left
      ? [
          <Notice key={`${key}:left`} role="note" message={left}>
            <NoticeButton onClick={show}>Show</NoticeButton>
          </Notice>,
        ]
      : []),
  ]);
}
