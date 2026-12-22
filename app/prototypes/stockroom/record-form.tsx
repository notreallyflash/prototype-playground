"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { api, newRequestId, type Recorded } from "./api-client";
import { LIMITS, REASON_LABELS } from "./data.mjs";
import { buildRequest, confirmationOf, emptyForm, KIND_LABELS, previewOf, reasonsFor, RECORD_KINDS, type RecordForm as Form, type RecordKind } from "./record.mjs";
import { NativeSelect } from "./toolbar";
import { useToast } from "./toast";
import type { ProductView, Reason } from "./types.mjs";

type Problem =
  | { kind: "field"; field: "amount" | "note"; message: string }
  | { kind: "conflict"; message: string }
  | { kind: "signed-out" }
  | { kind: "form"; message: string };

const AMOUNT_LABELS: Record<RecordKind, string> = { received: "Quantity received", shipped: "Quantity shipped", adjusted: "Quantity", counted: "Counted level" };

/**
 * Received / Shipped / Adjusted / Counted (W2–W4). The level is never typed
 * in: every change is a movement. A count sends the version it was based on,
 * so a stale one is refused (409) and can be reviewed without retyping.
 */
export function RecordForm({ product, onRecorded, onReview }: { product: ProductView; onRecorded: (result: Recorded) => void; onReview: () => Promise<void> }) {
  const [form, setForm] = useState<Form>(() => emptyForm());
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  // One id per attempt: a double tap or a retry after a network error is recorded once.
  const requestId = useRef<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const ids = useId();

  const update = (next: Partial<Form>) => {
    requestId.current = null;
    setProblem((p) => (p?.kind === "field" ? null : p));
    setForm((f) => ({ ...f, ...next }));
  };
  const choose = (kind: RecordKind) => update({ ...emptyForm(kind), amount: form.amount, note: form.note });

  const preview = previewOf(form, product.level);
  const fieldError = (field: "amount" | "note") => (problem?.kind === "field" && problem.field === field ? problem.message : null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    requestId.current ??= newRequestId();
    const built = buildRequest(form, { requestId: requestId.current, level: product.level, version: product.version });
    if (!built.ok) {
      setProblem({ kind: "field", field: built.field, message: built.message });
      (built.field === "amount" ? amountRef : noteRef).current?.focus();
      return;
    }
    setSaving(true);
    setProblem(null);
    const result = await api.record(product.id, built.body);
    setSaving(false);
    if (result.ok) {
      requestId.current = null;
      setForm((f) => ({ ...emptyForm(f.kind), reason: f.reason, direction: f.direction }));
      toast(confirmationOf(result.data.movement, { name: result.data.product.name, level: result.data.product.level, unit: result.data.product.unit }));
      onRecorded(result.data);
      return;
    }
    const { error } = result;
    if (error.status === 401) setProblem({ kind: "signed-out" });
    else if (error.code === "version_conflict") setProblem({ kind: "conflict", message: error.message });
    else if (error.code === "insufficient_stock" || error.fields?.quantity || error.fields?.countedLevel) {
      setProblem({ kind: "field", field: "amount", message: error.fields?.quantity ?? error.fields?.countedLevel ?? error.message });
      amountRef.current?.focus();
    } else if (error.fields?.note) {
      setProblem({ kind: "field", field: "note", message: error.fields.note });
      noteRef.current?.focus();
    } else setProblem({ kind: "form", message: error.message });
  }

  const amountError = fieldError("amount");
  const noteError = fieldError("note");

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4" aria-labelledby={`${ids}-title`}>
      <h3 id={`${ids}-title`} className="font-display text-lg leading-none font-[650]">
        Record
      </h3>
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">What happened</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RECORD_KINDS.map((kind) => {
            const selected = form.kind === kind;
            return (
              <label
                key={kind}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-2 text-sm transition-[border-color,color,box-shadow] duration-200 ease-out-quart has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-signal",
                  selected
                    ? "border-signal font-medium text-foreground shadow-[inset_0_0_0_1px_var(--signal)]"
                    : "text-muted-foreground hover:border-[color-mix(in_oklch,var(--signal)_60%,var(--border))] hover:text-foreground active:border-[color-mix(in_oklch,var(--signal)_60%,var(--border))] active:text-foreground",
                )}
              >
                <input type="radio" name={`${ids}-kind`} value={kind} checked={selected} onChange={() => choose(kind)} className="sr-only" />
                {KIND_LABELS[kind]}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${ids}-amount`}>{AMOUNT_LABELS[form.kind]}</Label>
          <Input
            ref={amountRef}
            id={`${ids}-amount`}
            inputMode="numeric"
            autoComplete="off"
            value={form.amount}
            onChange={(e) => update({ amount: e.target.value })}
            aria-invalid={amountError ? true : undefined}
            aria-describedby={amountError ? `${ids}-amount-error` : undefined}
            className="annotation h-11 rounded-xl text-base"
          />
        </div>
        {form.kind !== "counted" && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${ids}-reason`}>Reason</Label>
            <NativeSelect
              id={`${ids}-reason`}
              label="Reason"
              value={form.reason}
              onChange={(e) => update({ reason: e.target.value as Reason })}
            >
              {reasonsFor(form.kind).map((r) => (
                <option key={r} value={r}>
                  {REASON_LABELS[r]}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}
        {form.kind === "adjusted" && form.reason === "correction" && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${ids}-direction`}>Direction</Label>
            <NativeSelect id={`${ids}-direction`} label="Direction" value={form.direction} onChange={(e) => update({ direction: e.target.value === "add" ? "add" : "remove" })}>
              <option value="remove">Remove</option>
              <option value="add">Add</option>
            </NativeSelect>
          </div>
        )}
        {amountError && (
          <p id={`${ids}-amount-error`} className="col-span-2 -mt-1 text-sm text-destructive">
            {amountError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${ids}-note`}>
          Note <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input
          ref={noteRef}
          id={`${ids}-note`}
          value={form.note}
          maxLength={LIMITS.noteLength + 20}
          placeholder={form.kind === "received" ? "Supplier, order number" : ""}
          onChange={(e) => update({ note: e.target.value })}
          aria-invalid={noteError ? true : undefined}
          aria-describedby={noteError ? `${ids}-note-error` : undefined}
          className="h-11 rounded-xl text-base sm:text-sm"
        />
        {noteError && (
          <p id={`${ids}-note-error`} className="text-sm text-destructive">
            {noteError}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="annotation text-muted-foreground" aria-live="polite">
          {amountError ? " " : (preview ?? " ")}
        </p>
        <Button type="submit" className="h-11 min-w-28 rounded-xl" disabled={saving}>
          {saving ? "Saving…" : "Record"}
        </Button>
      </div>

      {problem?.kind === "conflict" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
          <p className="text-sm">{problem.message}</p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={async () => {
              await onReview();
              requestId.current = null;
              setProblem(null);
            }}
          >
            Review
          </Button>
        </div>
      )}
      {problem?.kind === "signed-out" && (
        <p role="alert" className="text-sm">
          You&apos;ve been signed out.{" "}
          <Link href="/login?next=%2Fprototypes%2Fstockroom" className="font-medium underline underline-offset-4">
            Sign in
          </Link>
        </p>
      )}
      {problem?.kind === "form" && (
        <p role="alert" className="text-sm text-destructive">
          {problem.message}
        </p>
      )}
    </form>
  );
}
