"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { api, newRequestId, type Recorded } from "./api-client";
import { LIMITS, REASON_LABELS } from "./data.mjs";
import { peekDraft, useDraft, writeDraft } from "./draft-store";
import { isRecordTyped, isUnanswered, readRecordDraft, recordKey, staysUnanswered, type FormProblem, type RecordDraft } from "./drafts.mjs";
import { Notice, NoticeButton, reveal, SignInLink } from "./form-problem";
import { buildRequest, confirmationOf, emptyForm, KIND_LABELS, previewOf, reasonsFor, RECORD_KINDS, type RecordForm as Form, type RecordKind } from "./record.mjs";
import { NativeSelect } from "./toolbar";
import { useToast } from "./toast";
import type { ProductView, Reason } from "./types.mjs";

const AMOUNT_LABELS: Record<RecordKind, string> = { received: "Quantity received", shipped: "Quantity shipped", adjusted: "Quantity", counted: "Counted level" };

const EMPTY = emptyForm();
const UNANSWERED = "It may have been recorded. Press Record again to check: it won't be counted twice.";

type RecordFormProps = {
  product: ProductView;
  dataSetId: string;
  onRecorded: (result: Recorded) => void;
  /** Loads the product (and the list) again: what is shown turned out to be old. */
  onStale: () => Promise<ProductView | null>;
};

/**
 * Received / Shipped / Adjusted / Counted (W2–W4). The level is never typed
 * in: every change is a movement. A count sends the version it was based on,
 * so a stale one is refused (409) and can be reviewed without retyping.
 *
 * Everything typed lives in the draft store, so it outlasts this form. So does
 * the request id: it stays the same until an answer says the entry was
 * recorded, even if the entry is edited or the sheet closed in between. The
 * server then recognises a retry, and says so if the entry has changed since.
 */
export function RecordForm({ product, dataSetId, onRecorded, onStale }: RecordFormProps) {
  const key = recordKey(dataSetId, product.id);
  const draft = useDraft(key, readRecordDraft);
  const form = draft?.form ?? EMPTY;
  const saving = draft?.saving ?? false;
  const problem: FormProblem | null = draft?.problem ?? (draft?.unanswered && !saving && isRecordTyped(form) ? { kind: "form", message: `No answer came last time. ${UNANSWERED}` } : null);
  const [kept, setKept] = useState(() => !!draft && isRecordTyped(draft.form));
  const mounted = useRef(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const ids = useId();

  const read = (): RecordDraft => peekDraft(key, readRecordDraft) ?? { form: EMPTY, requestId: null, unanswered: false, saving: false, problem: null, name: product.name, sku: product.sku };
  const patch = (next: Partial<RecordDraft>) => writeDraft(key, { ...read(), ...next });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const left = peekDraft(key, readRecordDraft);
      if (left && !left.saving && !left.unanswered && !isRecordTyped(left.form)) writeDraft(key, null);
    };
  }, [key]);

  // While an entry is being sent it can't change: what is recorded is what is shown.
  const update = (next: Partial<Form>) => {
    const now = read();
    if (now.saving) return;
    const stays = now.problem && now.problem.kind !== "field" && !(now.problem.kind === "conflict" && next.kind);
    patch({ form: { ...now.form, ...next }, problem: stays ? now.problem : null });
  };
  // An unanswered entry's id outlives its text: typing the same again is still a retry.
  const clear = () => {
    const { requestId, unanswered } = read();
    writeDraft(key, null);
    if (unanswered) patch({ requestId, unanswered });
    setKept(false);
    amountRef.current?.focus();
  };
  const choose = (kind: RecordKind) => update({ ...emptyForm(kind), amount: form.amount, note: form.note });

  const preview = previewOf(form, product.level);
  const fieldError = (field: "amount" | "note") => (problem?.kind === "field" && problem.field === field ? problem.message : null);

  async function send(another = false) {
    const now = read();
    if (now.saving) return;
    const requestId = (another ? null : now.requestId) ?? newRequestId();
    const built = buildRequest(now.form, { requestId, level: product.level, version: product.version });
    if (!built.ok) {
      patch({ problem: { kind: "field", field: built.field, message: built.message } });
      (built.field === "amount" ? amountRef : noteRef).current?.focus();
      return;
    }
    patch({ requestId, saving: true, problem: null });
    const result = await api.record(product.id, { ...built.body, dataSetId });
    if (result.ok) {
      const { form: sent } = read();
      // The next entry is often the same kind; a closed form keeps nothing.
      writeDraft(key, mounted.current ? { ...read(), form: { ...emptyForm(sent.kind), reason: sent.reason, direction: sent.direction }, requestId: null, unanswered: false, saving: false, problem: null } : null);
      setKept(false);
      toast(confirmationOf(result.data.movement, result.data.product));
      onRecorded(result.data);
      return;
    }
    const { error } = result;
    const unanswered = isUnanswered(error);
    const amountProblem = error.code === "insufficient_stock" ? error.message : (error.fields?.quantity ?? error.fields?.countedLevel);
    let problem: FormProblem = { kind: "form", message: unanswered ? `${error.message} ${UNANSWERED}` : error.message };
    if (error.status === 401) problem = { kind: "signed-out", message: "You've been signed out." };
    else if (error.code === "version_conflict") problem = { kind: "conflict", message: error.message };
    else if (error.code === "data_reset") problem = { kind: "reset", message: error.message };
    else if (error.code === "already_recorded") problem = { kind: "already", message: `Already recorded: ${error.movement && error.current ? confirmationOf(error.movement, error.current) : "your earlier entry."} What you see here has changed since and isn't recorded.` };
    else if (amountProblem) problem = { kind: "field", field: "amount", message: amountProblem };
    else if (error.fields?.note) problem = { kind: "field", field: "note", message: error.fields.note };
    patch({ saving: false, unanswered: staysUnanswered(error, now.unanswered), problem });
    // The sheet was closed or moved on meanwhile: say it where it can be seen.
    if (!mounted.current) return toast(`${unanswered ? "No answer for" : "Not recorded:"} ${product.name}. Your entry is kept; open the product to try again.`);
    if (problem.kind === "field") (problem.field === "amount" ? amountRef : noteRef).current?.focus();
    // The level shown was wrong; what was typed stays.
    if (error.code === "insufficient_stock" || error.code === "already_recorded") void onStale();
  }

  const amountError = fieldError("amount");
  const noteError = fieldError("note");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      noValidate
      className="flex flex-col gap-4"
      aria-labelledby={`${ids}-title`}
    >
      <h3 id={`${ids}-title`} className="font-display text-lg leading-none font-[650]">
        Record
      </h3>
      {kept && draft && isRecordTyped(form) && !saving && (
        <Notice role="note" message="Kept from earlier, not recorded yet.">
          <NoticeButton quiet onClick={clear}>
            Clear
          </NoticeButton>
        </Notice>
      )}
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
            data-record-amount
            value={form.amount}
            readOnly={saving}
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
          readOnly={saving}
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
        <Button type="submit" className="h-11 min-w-28 rounded-xl" disabled={saving} focusableWhenDisabled>
          {saving ? "Saving…" : "Record"}
        </Button>
      </div>

      {problem?.kind === "conflict" && (
        <Notice role="alert" message={problem.message}>
          <NoticeButton
            onClick={async () => {
              if (await onStale()) patch({ problem: null });
              amountRef.current?.focus();
            }}
          >
            Review
          </NoticeButton>
        </Notice>
      )}
      {problem?.kind === "reset" && (
        <Notice role="alert" message={`${problem.message} What you typed is kept.`}>
          <NoticeButton
            onClick={() => {
              // This form stays, now for the current data, so its field can hold focus.
              amountRef.current?.focus();
              setKept(false);
              void onStale();
            }}
          >
            Show the current data
          </NoticeButton>
        </Notice>
      )}
      {problem?.kind === "already" && (
        <Notice role="alert" message={problem.message}>
          <NoticeButton
            onClick={() => {
              amountRef.current?.focus();
              void send(true);
            }}
          >
            Record this too
          </NoticeButton>
          <NoticeButton quiet onClick={clear}>
            Discard it
          </NoticeButton>
        </Notice>
      )}
      {problem?.kind === "signed-out" && (
        <p ref={reveal} role="alert" className="text-sm">
          {problem.message} What you typed is kept. <SignInLink />
        </p>
      )}
      {problem?.kind === "form" && (
        <p ref={reveal} role="alert" className="text-sm text-destructive">
          {problem.message}
        </p>
      )}
    </form>
  );
}
