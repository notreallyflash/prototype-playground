"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, type ApiError } from "./api-client";
import { LIMITS } from "./data.mjs";
import { draftKeys, peekDraft, updateDraft, useDraft, useDraftChanges, writeDraft } from "./draft-store";
import { categoryKey, NEW_CATEGORY_KEY, parseKey, readCategoryDraft, readNewCategory, type CategoryDraft, type FormProblem, type NewCategoryDraft } from "./drafts.mjs";
import { cleanText, formatNumber } from "./format.mjs";
import { focusHeading, focusNotice, mayMoveFocus, Notice, NoticeButton, reveal } from "./form-problem";
import { MissedEntries } from "./missed";
import { unansweredIn } from "./operations.mjs";
import { Panel } from "./panel";
import { SETTLE_MS } from "./press-guard.mjs";
import { submitDraft } from "./submit";
import { useToast } from "./toast";
import type { CategoryView } from "./types.mjs";

const problemOf = (error: ApiError) => {
  if (error.status === 401) return "You've been signed out. Sign in again to save; what you typed is kept.";
  if (error.code === "data_reset") return `${error.message} This is the latest: check it, then save again.`;
  return error.fields?.name ?? error.message;
};
const say = (message: string): FormProblem => ({ kind: "form", message });
/** Shown on the field. What needs a decision has a notice of its own. */
const messageOf = (problem: FormProblem | null) => (problem?.kind === "form" ? problem.message : null);
const LENGTH_PROBLEM = say(`Enter a name of 1–${LIMITS.categoryNameLength} characters.`);
const RESET_SINCE = ", but the demo data has been reset since";
const isValid = (name: string) => name.length > 0 && name.length <= LIMITS.categoryNameLength;

type RowProps = { category: CategoryView; dataSetId: string; onChanged: (saved?: CategoryView) => void; isCurrent: (dataSetId: string) => boolean };

/**
 * One category, renamed in place. A stale rename is refused (409), with the
 * current name shown, and then only "Use my name" replaces it. The typed name is a draft,
 * so closing the sheet doesn't lose it, and an answer changes it only while it
 * is still the one that was sent.
 */
function CategoryRow({ category, dataSetId, onChanged, isCurrent }: RowProps) {
  const key = categoryKey(dataSetId, category.id);
  const draft = useDraft(key, readCategoryDraft);
  const saving = !!draft?.sending;
  const error = messageOf(draft?.problem ?? null);
  const renamed = draft?.problem?.kind === "renamed" ? draft.problem : null;
  const waiting = draft && !saving && !draft.problem ? unansweredIn(draft.unsettled, dataSetId) : null;
  const mounted = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const renameRef = useRef<HTMLButtonElement>(null);
  const ids = useId();
  const toast = useToast();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // The same name again still means something if a rename may be in place.
      updateDraft(key, readCategoryDraft, (d) => (d.text === d.name && !d.sending && d.unsettled.length === 0 ? null : d));
    };
  }, [key]);

  // Their new name can move the row in the list: keep the question in view.
  useEffect(() => {
    if (renamed && mayMoveFocus(formRef.current)) reveal(document.getElementById(`${ids}-renamed`));
  }, [renamed, category, ids]);

  /** Unedited. A rename sent without an answer is remembered, whether the form is open or not. */
  const fresh = (editing: boolean): CategoryDraft => ({ text: category.name, name: category.name, version: category.version, editing, unsettled: peekDraft(key, readCategoryDraft)?.unsettled ?? [], sending: null, problem: null });
  const start = () => {
    flushSync(() => writeDraft(key, fresh(true)));
    inputRef.current?.focus();
  };
  const stop = () => {
    const focus = mayMoveFocus(formRef.current);
    const closed = fresh(false);
    flushSync(() => writeDraft(key, closed.unsettled.length > 0 ? closed : null));
    if (focus) renameRef.current?.focus();
  };

  const cancel = () => {
    const now = peekDraft(key, readCategoryDraft);
    // It can't be called back, so the user has to know. One still being sent says so when it is answered.
    const open = now && !now.sending ? unansweredIn(now.unsettled, dataSetId) : null;
    if (open) toast(`No answer came for ${open.label}. It may still have been saved.`);
    stop();
  };

  /** `over`: the version whose name the user has chosen to replace. */
  async function save(over?: number) {
    const now = peekDraft(key, readCategoryDraft);
    if (!now || now.sending) return;
    const name = cleanText(now.text);
    // Not edited: nothing is sent, and nothing is said to be renamed.
    if (over === undefined && name === now.name && now.unsettled.length === 0) return stop();
    if (!isValid(name)) {
      writeDraft(key, { ...now, problem: LENGTH_PROBLEM });
      inputRef.current?.focus();
      return;
    }
    const what = { content: JSON.stringify({ name }), label: name, input: name, dataSetId };
    const { result, mine, unknown, told } = await submitDraft(key, readCategoryDraft, now, what, (requestIds) => api.renameCategory(category.id, { name, version: over ?? now.version, ...requestIds, dataSetId }), { edit: true });
    if (result.ok) {
      if (mine) stop();
      toast(`Renamed to ${name}${result.data.replayed && result.data.name !== name ? `, but someone has renamed it ${result.data.name} since` : !isCurrent(dataSetId) ? RESET_SINCE : mine ? "" : " before you cancelled"}.`);
      // Shown at once: opened again before the list has loaded, it would start from the old name.
      onChanged(isCurrent(dataSetId) ? result.data : undefined);
      return;
    }
    const { error: refused } = result;
    if (told === "saved" && mine) return stop();
    if (mine) {
      const conflict = refused.code === "version_conflict" ? refused.current : undefined;
      const settled = (d: CategoryDraft): CategoryDraft => ({
        ...d,
        ...(conflict
          ? { problem: { kind: "renamed", message: `It is now called ${conflict.name}.`, name: conflict.name, version: conflict.version } }
          : { problem: say(unknown ? `${refused.message} It may have been saved; press Save again to check.` : problemOf(refused)) }),
      });
      flushSync(() => updateDraft(key, readCategoryDraft, settled));
    }
    const tell = (text: string) => !told && toast(text);
    if (!mine) tell(unknown ? `No answer for renaming ${category.name}. It may have been renamed.` : `Not renamed: ${category.name}.`);
    else if (!mounted.current) tell(`${unknown ? "No answer for renaming" : "Not renamed:"} ${category.name}. The name you typed is kept.`);
    else if (mayMoveFocus(formRef.current)) {
      // In the field, the next Space would type over the question.
      if (refused.code === "version_conflict") focusNotice(`${ids}-renamed`);
      else inputRef.current?.focus();
    }
    if (refused.code === "version_conflict" || refused.code === "data_reset") onChanged();
  }

  if (!draft?.editing) {
    return (
      <li className="flex min-h-14 items-center justify-between gap-3 border-b py-1.5">
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm">{category.name}</span>
          <span className="annotation text-muted-foreground">
            {formatNumber(category.productCount)} {category.productCount === 1 ? "product" : "products"}
          </span>
        </span>
        <Button ref={renameRef} variant="ghost" className="h-11 rounded-xl" onClick={start} aria-label={`Rename ${category.name}`}>
          Rename
        </Button>
      </li>
    );
  }
  return (
    <li className="border-b py-3">
      <form
        ref={formRef}
        onSubmit={(event) => {
          event.preventDefault();
          if (renamed) focusNotice(`${ids}-renamed`);
          else void save();
        }}
        noValidate
        className="flex flex-col gap-2"
      >
        <Label htmlFor={`${ids}-name`} className="sr-only">
          New name for {category.name}
        </Label>
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            id={`${ids}-name`}
            value={draft.text}
            readOnly={saving}
            onChange={(e) => {
              const text = e.target.value;
              if (!saving) updateDraft(key, readCategoryDraft, (d) => ({ ...d, text, problem: null }));
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${ids}-error` : undefined}
            className="h-11 min-w-0 flex-1 rounded-xl text-base sm:text-sm"
          />
          <Button type="submit" className="h-11 rounded-xl" disabled={saving} focusableWhenDisabled>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button type="button" variant="ghost" className="h-11 rounded-xl" onClick={cancel}>
            Cancel
          </Button>
        </div>
        {error && (
          <p id={`${ids}-error`} className="text-sm text-destructive">
            {error}
          </p>
        )}
        {renamed && (
          <Notice role="alert" id={`${ids}-renamed`} message={renamed.message}>
            <NoticeButton
              onClick={() => {
                inputRef.current?.focus();
                void save(renamed.version);
              }}
            >
              Use my name
            </NoticeButton>
            <NoticeButton quiet onClick={stop}>
              Keep {renamed.name}
            </NoticeButton>
          </Notice>
        )}
        {waiting && <p className="text-sm">No answer came for {waiting.label}. It may have been saved; press Save to check.</p>}
      </form>
    </li>
  );
}

/** Names typed before the demo data was reset: the category may be another one now, so they are only shown. */
function LeftoverNames({ dataSetId }: { dataSetId: string }) {
  useDraftChanges();
  return draftKeys().map((key) => {
    const parts = parseKey(key);
    if (parts?.kind !== "category" || parts.dataSetId === dataSetId) return null;
    const draft = peekDraft(key, readCategoryDraft);
    if (!draft || cleanText(draft.text) === draft.name) return null;
    return (
      <Notice key={key} role="note" message={`Not saved before the demo data was reset: renaming ${draft.name} to ${draft.text}.`}>
        <NoticeButton
          quiet
          onClick={() => {
            focusHeading();
            writeDraft(key, null);
          }}
        >
          Discard
        </NoticeButton>
      </Notice>
    );
  });
}

type CategoriesSheetProps = Pick<RowProps, "dataSetId" | "onChanged" | "isCurrent"> & { open: boolean; categories: CategoryView[]; returnFocus: RefObject<HTMLElement | null>; onClose: () => void };

const NEW: NewCategoryDraft = { text: "", unsettled: [], missed: [], sending: null, problem: null };

/** Categories (W6): each with its product count, renamed in place, and Add. No deleting in v1. */
export function CategoriesSheet({ open, categories, dataSetId, returnFocus, onClose, onChanged, isCurrent }: CategoriesSheetProps) {
  const draft = useDraft(NEW_CATEGORY_KEY, readNewCategory) ?? NEW;
  const { text } = draft;
  const saving = !!draft.sending;
  const error = messageOf(draft.problem);
  const already = draft.problem?.kind === "already" ? draft.problem : null;
  const waiting = !saving && !draft.problem ? unansweredIn(draft.unsettled, dataSetId) : null;
  const formRef = useRef<HTMLFormElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const savedAt = useRef(-Infinity);
  const ids = useId();
  const toast = useToast();

  // The one that was added joins the list, which pushes this down after it came into view.
  const asks = already !== null || draft.missed.length > 0;
  useEffect(() => {
    if (asks && mayMoveFocus(formRef.current)) reveal(formRef.current);
  }, [asks, categories]);

  const missedWithout = (id: string) => (peekDraft(NEW_CATEGORY_KEY, readNewCategory) ?? NEW).missed.filter((m) => m.id !== id);
  const type = (text: string) => {
    const now = peekDraft(NEW_CATEGORY_KEY, readNewCategory) ?? NEW;
    // What was already added stays said while there is a name it is about.
    if (!now.sending) writeDraft(NEW_CATEGORY_KEY, { ...now, text, problem: now.problem?.kind === "already" && text.trim() !== "" ? now.problem : null });
  };

  async function add() {
    const now = peekDraft(NEW_CATEGORY_KEY, readNewCategory) ?? NEW;
    if (now.sending) return;
    // The second half of a double click finds the name added and the field empty: nothing is wrong with it.
    if (now.text === "" && performance.now() - savedAt.current < SETTLE_MS) return;
    const name = cleanText(now.text);
    if (!isValid(name)) {
      writeDraft(NEW_CATEGORY_KEY, { ...now, problem: LENGTH_PROBLEM });
      newRef.current?.focus();
      return;
    }
    const what = { content: JSON.stringify({ name }), label: name, input: name, dataSetId };
    const { result, mine, unknown, told, unrecorded } = await submitDraft(NEW_CATEGORY_KEY, readNewCategory, now, what, (requestIds) => api.createCategory({ name, ...requestIds, dataSetId }));
    const change = (next: Partial<NewCategoryDraft>) => mine && updateDraft(NEW_CATEGORY_KEY, readNewCategory, (d) => ({ ...d, ...next }));
    if (result.ok) {
      if (mine) savedAt.current = performance.now();
      change({ text: "" });
      toast(`${result.data.replayed ? "Already added" : "Added"} ${result.data.name}${isCurrent(dataSetId) ? "" : RESET_SINCE}.${unrecorded.length > 0 ? ` Not added: ${unrecorded.map((o) => o.label).join(", ")}.` : ""}`);
      onChanged();
    } else {
      const { error: refused } = result;
      change({
        problem:
          refused.code === "already_recorded"
            ? { kind: "already", message: `${refused.message} ${name} isn't added.`, again: null }
            : say(unknown ? `${refused.message} It may have been added; press Add again to check.` : problemOf(refused)),
      });
      if (!told && !newRef.current) toast(`${unknown ? "No answer for" : "Not added:"} ${name}.${mine ? " The name you typed is kept." : ""}`);
      if (refused.code === "already_recorded" || refused.code === "data_reset") onChanged();
    }
    if (mine && mayMoveFocus(formRef.current)) newRef.current?.focus();
  }

  return (
    <Panel open={open} returnFocus={returnFocus} onClose={onClose} title="Categories" description={`${formatNumber(categories.length)} categories`}>
      <LeftoverNames dataSetId={dataSetId} />
      <ul aria-label="Categories">
        {categories.map((c) => (
          <CategoryRow key={`${dataSetId}:${c.id}`} category={c} dataSetId={dataSetId} onChanged={onChanged} isCurrent={isCurrent} />
        ))}
      </ul>
      <form
        ref={formRef}
        onSubmit={(event) => {
          event.preventDefault();
          // Once an earlier one is known to be added, only the notice's own button adds another.
          if (already) focusNotice(`${ids}-already`);
          else void add();
        }}
        noValidate
        className="flex flex-col gap-1.5"
      >
        <Label htmlFor={`${ids}-new`}>New category</Label>
        <div className="flex gap-2">
          <Input
            ref={newRef}
            id={`${ids}-new`}
            value={text}
            readOnly={saving}
            autoComplete="off"
            onChange={(e) => type(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${ids}-new-error` : undefined}
            className="h-11 min-w-0 flex-1 rounded-xl text-base sm:text-sm"
          />
          <Button type="submit" className="h-11 rounded-xl" disabled={saving} focusableWhenDisabled>
            {saving ? "Adding…" : "Add"}
          </Button>
        </div>
        {error && (
          <p id={`${ids}-new-error`} className="text-sm text-destructive">
            {error}
          </p>
        )}
        {already && (
          <Notice role="alert" id={`${ids}-already`} message={already.message}>
            <NoticeButton
              onClick={() => {
                newRef.current?.focus();
                void add();
              }}
            >
              Add this too
            </NoticeButton>
            <NoticeButton
              quiet
              onClick={() => {
                newRef.current?.focus();
                type("");
              }}
            >
              Discard it
            </NoticeButton>
          </Notice>
        )}
        <MissedEntries
          entries={draft.missed}
          said="added"
          onPutBack={
            !text && !saving
              ? (entry) => {
                  const missed = missedWithout(entry.id);
                  type(entry.input);
                  updateDraft(NEW_CATEGORY_KEY, readNewCategory, (d) => ({ ...d, missed }));
                }
              : undefined
          }
          onDismiss={(entry) => {
            const missed = missedWithout(entry.id);
            updateDraft(NEW_CATEGORY_KEY, readNewCategory, (d) => ({ ...d, missed }));
          }}
        />
        {waiting && (
          <Notice role="note" message={`No answer came for ${waiting.label}. It may have been added.${text ? " Add checks that first." : ""}`}>
            {!text && (
              <NoticeButton
                onClick={() => {
                  focusHeading();
                  type(waiting.input);
                }}
              >
                Put it back
              </NoticeButton>
            )}
          </Notice>
        )}
      </form>
    </Panel>
  );
}
