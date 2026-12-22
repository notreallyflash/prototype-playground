"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, type ApiError } from "./api-client";
import { LIMITS } from "./data.mjs";
import { formatNumber } from "./format.mjs";
import { Panel } from "./panel";
import { useToast } from "./toast";
import type { CategoryView } from "./types.mjs";

const problemOf = (error: ApiError) => (error.status === 401 ? "You've been signed out. Sign in again to save." : (error.fields?.name ?? error.message));

/** One category, renamed in place. A stale rename is refused (409) with the current name shown. */
function CategoryRow({ category, onSaved }: { category: CategoryView; onSaved: () => void }) {
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ids = useId();
  const toast = useToast();

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (name === null || saving) return;
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > LIMITS.categoryNameLength) {
      setError(`Enter a name of 1–${LIMITS.categoryNameLength} characters.`);
      document.getElementById(`${ids}-name`)?.focus();
      return;
    }
    setSaving(true);
    const result = await api.renameCategory(category.id, trimmed, category.version);
    setSaving(false);
    if (result.ok) {
      setName(null);
      setError(null);
      toast(`Renamed to ${result.data.name}.`);
      onSaved();
    } else {
      setError(result.error.code === "version_conflict" ? `${result.error.message} Cancel to see the current name.` : problemOf(result.error));
      document.getElementById(`${ids}-name`)?.focus();
    }
  }

  if (name === null) {
    return (
      <li className="flex min-h-14 items-center justify-between gap-3 border-b py-1.5">
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm">{category.name}</span>
          <span className="annotation text-muted-foreground">
            {formatNumber(category.productCount)} {category.productCount === 1 ? "product" : "products"}
          </span>
        </span>
        <Button variant="ghost" className="h-11 rounded-xl" onClick={() => setName(category.name)} aria-label={`Rename ${category.name}`}>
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
            id={`${ids}-name`}
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${ids}-error` : undefined}
            className="h-11 min-w-0 flex-1 rounded-xl text-base sm:text-sm"
          />
          <Button type="submit" className="h-11 rounded-xl" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-11 rounded-xl"
            onClick={() => {
              setName(null);
              setError(null);
              onSaved();
            }}
          >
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

/** Categories (W6): each with its product count, renamed in place, and Add. No deleting in v1. */
export function CategoriesSheet({ open, categories, onClose, onChanged }: { open: boolean; categories: CategoryView[]; onClose: () => void; onChanged: () => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ids = useId();
  const toast = useToast();

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > LIMITS.categoryNameLength) {
      setError(`Enter a name of 1–${LIMITS.categoryNameLength} characters.`);
      document.getElementById(`${ids}-new`)?.focus();
      return;
    }
    setSaving(true);
    const result = await api.createCategory(trimmed);
    setSaving(false);
    if (result.ok) {
      setName("");
      setError(null);
      toast(`Added ${result.data.name}.`);
      onChanged();
    } else {
      setError(problemOf(result.error));
      document.getElementById(`${ids}-new`)?.focus();
    }
  }

  return (
    <Panel open={open} onClose={onClose} title="Categories" description={`${formatNumber(categories.length)} categories`}>
      <ul aria-label="Categories">
        {categories.map((c) => (
          <CategoryRow key={`${c.id}:${c.version}`} category={c} onSaved={onChanged} />
        ))}
      </ul>
      <form onSubmit={add} noValidate className="flex flex-col gap-1.5">
        <Label htmlFor={`${ids}-new`}>New category</Label>
        <div className="flex gap-2">
          <Input
            id={`${ids}-new`}
            value={name}
            autoComplete="off"
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${ids}-new-error` : undefined}
            className="h-11 min-w-0 flex-1 rounded-xl text-base sm:text-sm"
          />
          <Button type="submit" className="h-11 rounded-xl" disabled={saving}>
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
