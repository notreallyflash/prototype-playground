"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, newRequestId, type ApiError } from "./api-client";
import { LIMITS } from "./data.mjs";
import { draftKeys, peekDraft, useDraft, useDraftChanges, writeDraft } from "./draft-store";
import { categoryKey, isUnanswered, NEW_CATEGORY_KEY, parseKey, readCategoryDraft, readNewCategory } from "./drafts.mjs";
import { formatNumber } from "./format.mjs";
import { Notice, NoticeButton } from "./form-problem";
import { Panel } from "./panel";
import { useToast } from "./toast";
import type { CategoryView } from "./types.mjs";

const problemOf = (error: ApiError) => {
  if (error.status === 401) return "You've been signed out. Sign in again to save; what you typed is kept.";
  if (error.code === "data_reset") return `${error.message} This is the latest: check it, then save again.`;
  return error.fields?.name ?? error.message;
};
const LENGTH_PROBLEM = `Enter a name of 1–${LIMITS.categoryNameLength} characters.`;
const isValid = (name: string) => name.length > 0 && name.length <= LIMITS.categoryNameLength;

type RowProps = { category: CategoryView; dataSetId: string; onChanged: () => void };

/**
 * One category, renamed in place. A stale rename is refused (409), with the
 * current name shown; saving again then means it. The typed name is a draft,
 * so closing the sheet doesn't lose it.
 */
function CategoryRow({ category, dataSetId, onChanged }: RowProps) {
  const key = categoryKey(dataSetId, category.id);
  const draft = useDraft(key, readCategoryDraft);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const mounted = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const renameRef = useRef<HTMLButtonElement>(null);
  const ids = useId();
  const toast = useToast();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const left = peekDraft(key, readCategoryDraft);
      if (left && left.text === left.name) writeDraft(key, null);
    };
  }, [key]);

  const start = () => {
    flushSync(() => writeDraft(key, { text: category.name, name: category.name, version: category.version }));
    inputRef.current?.focus();
  };
  const stop = () => {
    flushSync(() => {
      writeDraft(key, null);
      setError(null);
    });
    renameRef.current?.focus();
  };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || saving) return;
    const name = draft.text.trim();
    if (!isValid(name)) {
      setError(LENGTH_PROBLEM);
      inputRef.current?.focus();
      return;
    }
    setSaving(true);
    const result = await api.renameCategory(category.id, { name, version: draft.version, dataSetId });
    setSaving(false);
    if (result.ok) {
      if (mounted.current) stop();
      else writeDraft(key, null);
      toast(`Renamed to ${result.data.name}.`);
      onChanged();
      return;
    }
    const { error: refused } = result;
    if (!mounted.current) return toast(`Not renamed: ${category.name}. The name you typed is kept.`);
    if (refused.code === "version_conflict" && refused.current) {
      writeDraft(key, { ...draft, name: refused.current.name, version: refused.current.version });
      setError(`It is now called ${refused.current.name}. Save again to use your name.`);
    } else setError(problemOf(refused));
    inputRef.current?.focus();
    if (refused.code === "version_conflict" || refused.code === "data_reset") onChanged();
  }

  if (!draft) {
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
      <form onSubmit={save} noValidate className="flex flex-col gap-2">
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
              writeDraft(key, { ...draft, text: e.target.value });
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${ids}-error` : undefined}
            className="h-11 min-w-0 flex-1 rounded-xl text-base sm:text-sm"
          />
          <Button type="submit" className="h-11 rounded-xl" disabled={saving} focusableWhenDisabled>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button type="button" variant="ghost" className="h-11 rounded-xl" disabled={saving} onClick={stop}>
            Cancel
          </Button>
        </div>
        {error && (
          <p id={`${ids}-error`} className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </li>
  );
}

/** Names typed before the demo data was reset: the category may be another one now, so they are only shown. */
function LeftoverNames({ dataSetId, onDiscarded }: { dataSetId: string; onDiscarded: () => void }) {
  useDraftChanges();
  return draftKeys().map((key) => {
    const parts = parseKey(key);
    if (parts?.kind !== "category" || parts.dataSetId === dataSetId) return null;
    const draft = peekDraft(key, readCategoryDraft);
    if (!draft || draft.text === draft.name) return null;
    return (
      <Notice key={key} role="note" message={`Not saved before the demo data was reset: renaming ${draft.name} to ${draft.text}.`}>
        <NoticeButton
          quiet
          onClick={() => {
            writeDraft(key, null);
            onDiscarded();
          }}
        >
          Discard
        </NoticeButton>
      </Notice>
    );
  });
}

type CategoriesSheetProps = { open: boolean; categories: CategoryView[]; dataSetId: string; onClose: () => void; onChanged: () => void };

/** Categories (W6): each with its product count, renamed in place, and Add. No deleting in v1. */
export function CategoriesSheet({ open, categories, dataSetId, onClose, onChanged }: CategoriesSheetProps) {
  const draft = useDraft(NEW_CATEGORY_KEY, readNewCategory);
  const text = draft?.text ?? "";
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const newRef = useRef<HTMLInputElement>(null);
  const ids = useId();
  const toast = useToast();

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const name = text.trim();
    if (!isValid(name)) {
      setError(LENGTH_PROBLEM);
      newRef.current?.focus();
      return;
    }
    // Kept until an answer comes, so a retry is recognised (as in record-form.tsx).
    const requestId = draft?.requestId ?? newRequestId();
    writeDraft(NEW_CATEGORY_KEY, { text, requestId });
    setSaving(true);
    const result = await api.createCategory({ name, requestId, dataSetId });
    setSaving(false);
    if (result.ok) {
      writeDraft(NEW_CATEGORY_KEY, null);
      setError(null);
      newRef.current?.focus();
      toast(`Added ${result.data.name}.`);
      onChanged();
      return;
    }
    const { error: refused } = result;
    if (refused.code === "already_recorded") {
      writeDraft(NEW_CATEGORY_KEY, { text, requestId: null });
      setError(`${refused.message} Press Add again to add this one too.`);
    } else setError(isUnanswered(refused) ? `${refused.message} It may have been added; press Add again to check.` : problemOf(refused));
    if (newRef.current) newRef.current.focus();
    else toast(`Not added: ${name}. The name you typed is kept.`);
    if (refused.code === "already_recorded" || refused.code === "data_reset") onChanged();
  }

  return (
    <Panel open={open} onClose={onClose} title="Categories" description={`${formatNumber(categories.length)} categories`}>
      <LeftoverNames dataSetId={dataSetId} onDiscarded={() => newRef.current?.focus()} />
      <ul aria-label="Categories">
        {categories.map((c) => (
          <CategoryRow key={`${dataSetId}:${c.id}`} category={c} dataSetId={dataSetId} onChanged={onChanged} />
        ))}
      </ul>
      <form onSubmit={add} noValidate className="flex flex-col gap-1.5">
        <Label htmlFor={`${ids}-new`}>New category</Label>
        <div className="flex gap-2">
          <Input
            ref={newRef}
            id={`${ids}-new`}
            value={text}
            readOnly={saving}
            autoComplete="off"
            onChange={(e) => {
              writeDraft(NEW_CATEGORY_KEY, { text: e.target.value, requestId: draft?.requestId ?? null });
              setError(null);
            }}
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
      </form>
    </Panel>
  );
}
