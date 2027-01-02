"use client";

import { useEffect, useId, useRef } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Label } from "@/components/ui/label";
import { isLeaving } from "@/lib/unsaved";
import { cn } from "@/lib/utils";
import { api, type Recorded } from "./api-client";
import { LIMITS, REASON_LABELS } from "./data.mjs";
import { peekDraft, updateDraft, useDraft, writeDraft } from "./draft-store";
import { describeEntry, isRecordTyped, readRecordDraft, recordKey, type FormProblem, type RecordDraft } from "./drafts.mjs";
import { focusHeading, focusNotice, mayMoveFocus, Notice, NoticeButton, reveal, SignInLink } from "./form-problem";
import { MissedEntries } from "./missed";
import { unansweredIn } from "./operations.mjs";
import { amountOf, asSent, buildRequest, confirmationOf, contentOf, emptyForm, isStaleCount, KIND_LABELS, nextForm, previewOf, reasonsFor, rebaseCount, RECORD_KINDS, staleCountText, withBasis, type RecordForm as Form, type RecordKind } from "./record.mjs";
import { SETTLE_MS } from "./press-guard.mjs";
import { submitDraft } from "./submit";
import { useToast } from "./toast";
import type { ProductView, Reason } from "./types.mjs";

const AMOUNT_LABELS: Record<RecordKind, string> = { received: "Quantity received", shipped: "Quantity shipped", adjusted: "Quantity", counted: "Counted level" };

const EMPTY = emptyForm();
const UNANSWERED = "It may have been recorded. Press Record again to check: it won't be counted twice.";

type RecordFormProps = {
  product: ProductView;
  dataSetId: string;
  onRecorded: (result: Recorded, dataSetId: string) => void;
  /** Loads the product (and the list) again: what is shown turned out to be old. */
  onStale: () => Promise<ProductView | null>;
  /** Whether a data set is still the one in use, as far as the page knows. */
  isCurrent: (dataSetId: string) => boolean;
};

/**
 * Received / Shipped / Adjusted / Counted (W2–W4). The level is never typed
 * in: every change is a movement. A count keeps the version it was entered
 * against, however long it waits; once the product has changed since, the form
 * says how and only "Keep my count" or "Count again" goes on.
 *
 * What is typed lives in the draft store, so it outlasts this form. An entry
 * sent without an answer is kept beside it as an operation of its own
 * (operations.mjs): editing or clearing the text doesn't touch it, and the
 * next Record settles it. If it had been recorded, the form says so, and only
 * "Record another" records the same again. If it never was, that is said until
 * the user puts it back or dismisses it, whatever else is recorded meanwhile.
 */
export function RecordForm({ product, dataSetId, onRecorded, onStale, isCurrent }: RecordFormProps) {
  const key = recordKey(dataSetId, product.id);
  const draft = useDraft(key, readRecordDraft);
  const form = draft?.form ?? EMPTY;
  const typed = isRecordTyped(form);
  const saving = !!draft?.sending;
  const problem = draft?.problem ?? null;
  const missed = draft?.missed ?? [];
  const waiting = !saving && !problem && draft ? unansweredIn(draft.unsettled, dataSetId) : null;
  const same = waiting !== null && waiting.content === contentOf(form);
  const mounted = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);
  const savedAt = useRef(-Infinity);
  const toast = useToast();
  const ids = useId();

  const read = (): RecordDraft => peekDraft(key, readRecordDraft) ?? { form: EMPTY, unsettled: [], missed: [], sending: null, problem: null, kept: false, name: product.name, sku: product.sku };
  const patch = (next: Partial<RecordDraft>) => writeDraft(key, { ...read(), ...next });
  /** A count from before the product last changed. One still waiting for its answer is checked first: it may be that change. */
  const isStale = (d: RecordDraft) => isStaleCount(d.form, product) && !d.unsettled.some((o) => o.dataSetId === dataSetId && o.content === contentOf(d.form));
  const stale = !!draft && !saving && problem?.kind !== "already" && problem?.kind !== "reset" && isStale(draft);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      updateDraft(key, readRecordDraft, (d) => {
        const typed = isRecordTyped(d.form);
        return typed || d.sending || d.unsettled.length > 0 || d.missed.length > 0 ? { ...d, kept: typed } : null;
      });
    };
  }, [key]);

  // While an entry is being sent it can't change: what is recorded is what is shown.
  const update = (next: Partial<Form>) => {
    const now = read();
    if (now.sending) return;
    const form = withBasis({ ...now.form, ...next }, product);
    // These still hold after an edit; the rest was about the text as it was.
    const stays = now.problem?.kind === "reset" || now.problem?.kind === "signed-out" || (now.problem?.kind === "conflict" && !next.kind) || (now.problem?.kind === "already" && !now.problem.again);
    patch({ form, kept: now.kept && isRecordTyped(form), problem: stays ? now.problem : null });
  };
  /** The next entry is often the same kind; one the user chose never changes by itself. */
  const clear = () => {
    patch({ form: nextForm(read().form), kept: false, problem: null });
    amountRef.current?.focus();
  };
  const choose = (kind: RecordKind) => update({ ...emptyForm(kind), amount: form.amount, note: form.note, basis: form.basis });

  const preview = previewOf(form, product.level);
  const fieldError = (field: "amount" | "note") => (problem?.kind === "fields" ? (problem.fields[field] ?? null) : null);
  const focusField = (fields: Record<string, string>) => (fields.amount ? amountRef : noteRef).current?.focus();

  async function send() {
    const now = read();
    if (now.sending) return;
    // The second half of a double click finds the form saved and empty: nothing is wrong with it.
    if (!isRecordTyped(now.form) && performance.now() - savedAt.current < SETTLE_MS) return;
    const content = contentOf(now.form);
    const form = asSent(now.form, now.unsettled.find((o) => o.dataSetId === dataSetId && o.content === content)?.input);
    const built = buildRequest(form, { requestId: "" });
    if (!built.ok || content === null) {
      const fields = built.ok ? {} : { [built.field]: built.message };
      patch({ problem: { kind: "fields", fields } });
      focusField(fields);
      return;
    }
    const { result, mine, unknown, told, unrecorded } = await submitDraft(key, readRecordDraft, now, { content, label: describeEntry(form), input: form, dataSetId }, (requestIds) =>
      api.record(product.id, { ...built.body, ...requestIds, dataSetId }),
    );
    const here = mine && mounted.current;
    const change = (next: Partial<RecordDraft>) => mine && updateDraft(key, readRecordDraft, (d) => ({ ...d, ...next }));

    if (result.ok) {
      if (mine) savedAt.current = performance.now();
      const { movement, product: recorded, replayed } = result.data;
      const said = confirmationOf(movement, recorded);
      const gone = !isCurrent(dataSetId);
      const missing = unrecorded.map((o) => o.label).join(", ");
      // Sign out has been pressed: a toast may go with the page before it is read, and a sign-out
      // that then fails would bring back an empty form. So it is kept with the draft as well.
      const left = !gone && isLeaving();
      const already: FormProblem | null =
        replayed && !gone ? { kind: "already", message: `Already recorded: ${said}`, again: form } : left ? { kind: "already", message: `Recorded: ${said}`, again: form } : null;
      change({
        form: nextForm(form),
        kept: false,
        problem: already && left ? { ...already, left } : already,
        // The reset took everything, recorded or not.
        ...(gone ? { missed: [] } : {}),
      });
      if (gone) toast(`${describeEntry(form)} was recorded for ${recorded.name}, but the demo data has been reset since.`);
      else if (!replayed || !here) toast(`${replayed ? "Already recorded: " : ""}${said}${missing && !here ? ` Not recorded: ${missing}.` : ""}`);
      onRecorded(result.data, dataSetId);
      return;
    }

    const { error } = result;
    let next: FormProblem = { kind: "form", message: unknown ? `${error.message} ${UNANSWERED}` : error.message };
    const amount = error.code === "insufficient_stock" ? error.message : (error.fields?.quantity ?? error.fields?.countedLevel);
    if (error.status === 401) next = { kind: "signed-out", message: "You've been signed out." };
    else if (error.code === "version_conflict") next = { kind: "conflict", message: error.message };
    else if (error.code === "data_reset") next = { kind: "reset", message: error.message };
    else if (error.code === "already_recorded") {
      const said = error.movement && error.current ? confirmationOf(error.movement, error.current) : "your earlier entry.";
      next = { kind: "already", message: `Already recorded: ${said} What you see here is different and isn't recorded.`, again: null };
    } else if (amount) next = { kind: "fields", fields: { amount } };
    else if (error.fields?.note) next = { kind: "fields", fields: { note: error.fields.note } };
    change({ problem: next });
    // The sheet was closed or moved on meanwhile: say it where it can be seen.
    // Signing out meanwhile dropped it.
    const tell = (text: string) => !told && toast(text);
    if (!here) tell(`${unknown ? "No answer for" : "Not recorded:"} ${product.name}.${peekDraft(key, readRecordDraft) ? " Your entry is kept; open the product to try again." : ""}`);
    else if (next.kind === "fields" && mayMoveFocus(formRef.current)) focusField(next.fields);
    // The level shown was wrong; what was typed stays.
    if (["insufficient_stock", "version_conflict", "already_recorded", "refused"].includes(error.code)) void onStale();
  }

  /** Once an earlier entry is known to be recorded, only its own buttons record more. */
  const submit = () => {
    if (problem?.kind === "already" && (problem.again || typed)) focusNotice(`${ids}-already`);
    else sendUnlessStale();
  };
  const sendUnlessStale = () => {
    if (problem?.kind === "reset" || !isStale(read())) return void send();
    if (problem?.kind === "already") flushSync(() => patch({ problem: null }));
    focusNotice(`${ids}-stale`);
  };

  const without = (id: string) => read().missed.filter((m) => m.id !== id);

  const amountError = fieldError("amount");
  const noteError = fieldError("note");

  return (
    <form
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      noValidate
      className="flex flex-col gap-4"
      aria-labelledby={`${ids}-title`}
    >
      <h3 id={`${ids}-title`} tabIndex={-1} data-form-heading className="font-display text-lg leading-none font-[650]">
        Record
      </h3>
      {draft?.kept && typed && !saving && (
        <Notice role="note" message={same ? "Kept from earlier." : "Kept from earlier, not recorded yet."}>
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

      {stale && draft && (
        <Notice role="alert" id={`${ids}-stale`} message={`${staleCountText(form, product)} Keep your count only if it includes that.`}>
          {amountOf(form) !== null && (
            <NoticeButton
              onClick={() => {
                focusHeading();
                patch({ form: rebaseCount(form, product), problem: null });
              }}
            >
              Keep my count
            </NoticeButton>
          )}
          <NoticeButton
            quiet
            onClick={() => {
              amountRef.current?.focus();
              patch({ form: { ...form, amount: "", basis: null }, kept: false, problem: null });
            }}
          >
            Count again
          </NoticeButton>
        </Notice>
      )}
      {problem?.kind === "conflict" && !stale && (
        <Notice role="alert" message={problem.message}>
          <NoticeButton
            onClick={async () => {
              focusHeading();
              // Only this warning goes, and only once the latest level is shown.
              if (await onStale()) updateDraft(key, readRecordDraft, (d) => (d.problem === problem ? { ...d, problem: null } : d));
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
              // This form stays, now for the current data, so its heading can hold focus.
              focusHeading();
              void onStale();
            }}
          >
            Show the current data
          </NoticeButton>
        </Notice>
      )}
      {problem?.kind === "already" && (
        <Notice role="alert" id={`${ids}-already`} message={problem.message}>
          <NoticeButton
            onClick={() => {
              // What was sent before is settled, so this goes as a new entry.
              if (problem.again) patch({ form: problem.again });
              amountRef.current?.focus();
              sendUnlessStale();
            }}
          >
            {problem.again ? "Record another" : "Record this too"}
          </NoticeButton>
          <NoticeButton quiet onClick={clear}>
            {problem.again ? "Done" : "Discard it"}
          </NoticeButton>
        </Notice>
      )}
      <MissedEntries
        entries={missed}
        said="recorded"
        onPutBack={!typed && !saving && problem?.kind !== "already" ? (entry) => patch({ form: entry.input, problem: null, missed: without(entry.id) }) : undefined}
        onDismiss={(entry) => patch({ missed: without(entry.id) })}
      />
      {waiting && same && (
        <p ref={reveal} role="alert" className="text-sm text-destructive">
          No answer came last time. {UNANSWERED}
        </p>
      )}
      {waiting && !same && (
        <Notice role="note" message={`No answer came for ${waiting.label}. It may have been recorded.${typed ? " Record checks that first." : ""}`}>
          {!typed && (
            <NoticeButton
              onClick={() => {
                focusHeading();
                patch({ form: waiting.input });
              }}
            >
              Put it back
            </NoticeButton>
          )}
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
