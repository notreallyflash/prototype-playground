"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Label } from "@/components/ui/label";
import { api, type ApiError, type ProductFields } from "./api-client";
import { LIMITS, SKU_PATTERN, UNITS } from "./data.mjs";
import { peekDraft, updateDraft, useDraft, writeDraft } from "./draft-store";
import { isOwnSave, isProductChanged, PRODUCT_FIELDS as ORDER, PRODUCT_LABELS, readProductDraft, rebase, sameValue, type FormProblem, type Missed, type ProductDraft, type ProductValues } from "./drafts.mjs";
import { cleanSku, cleanText, moneyInput, parseMoney, parseWhole, unitLabel } from "./format.mjs";
import { focusHeading, focusNotice, mayMoveFocus, Notice, NoticeButton, reveal, SignInLink } from "./form-problem";
import { MissedEntries } from "./missed";
import { unansweredIn } from "./operations.mjs";
import { submitDraft, type Told } from "./submit";
import { useToast } from "./toast";
import type { CategoryView, ProductView, Unit } from "./types.mjs";

type Field = keyof ProductValues;
type Values = ProductValues;

const unansweredText = (creating: boolean) => `It may have been saved. Press ${creating ? "Add product" : "Save changes"} again to check${creating ? ": it won't be added twice" : ""}.`;

function initialValues(product: ProductFields | null, categories: CategoryView[]): Values {
  return {
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    categoryId: product?.categoryId ?? categories[0]?.id ?? "",
    unit: product?.unit ?? "each",
    unitCost: product ? moneyInput(product.unitCost) : "",
    reorderPoint: product ? String(product.reorderPoint) : "",
    openingLevel: "",
  };
}

/** Checks what can be checked here; the server checks everything again. */
function check(values: Values, creating: boolean) {
  const errors: Partial<Record<Field, string>> = {};
  const name = cleanText(values.name);
  if (!name) errors.name = "Name is required.";
  else if (name.length > LIMITS.nameLength) errors.name = `Name can be at most ${LIMITS.nameLength} characters.`;
  if (!SKU_PATTERN.test(cleanSku(values.sku))) errors.sku = "SKU: 3–20 letters, digits or hyphens, starting with a letter or digit.";
  if (!values.categoryId) errors.categoryId = "Choose a category.";
  const unitCost = parseMoney(values.unitCost);
  if (unitCost === null || unitCost > LIMITS.maxUnitCost) errors.unitCost = "Enter an amount in dinars, such as 1.250.";
  const reorderPoint = parseWhole(values.reorderPoint, LIMITS.maxReorderPoint);
  if (reorderPoint === null) errors.reorderPoint = "Enter a whole number, 0 or more.";
  const openingLevel = values.openingLevel.trim() === "" ? 0 : parseWhole(values.openingLevel, LIMITS.maxQuantity);
  if (creating && openingLevel === null) errors.openingLevel = "Enter a whole number, 0 or more.";
  return { errors, unitCost: unitCost ?? 0, reorderPoint: reorderPoint ?? 0, openingLevel: openingLevel ?? 0 };
}

/** What is sent for these values, once checked. */
const fieldsOf = (values: Values, checked: ReturnType<typeof check>): ProductFields => ({
  name: cleanText(values.name),
  sku: cleanSku(values.sku),
  categoryId: values.categoryId,
  unit: values.unit as Unit,
  unitCost: checked.unitCost,
  reorderPoint: checked.reorderPoint,
});

/** The same for the same product to add, or the same edit, as JSON; null until it is valid. */
function contentOf(values: Values, creating: boolean) {
  const checked = check(values, creating);
  return Object.keys(checked.errors).length > 0 ? null : JSON.stringify({ ...fieldsOf(values, checked), ...(creating ? { openingLevel: checked.openingLevel } : {}) });
}

/** The draft once reviewed, saying what is left of it. */
const reviewed = (draft: ProductDraft): ProductDraft => ({
  ...draft,
  problem: { kind: "reviewed", message: isProductChanged(draft) ? "This is the latest, with your changes. Nothing is saved yet." : "This is the latest. None of your changes are left to save." },
});

type ProductFormProps = {
  /** null to add a product */
  product: ProductView | null;
  categories: CategoryView[];
  dataSetId: string;
  /** Where the draft is kept (draft-store.ts). */
  draftKey: string;
  /**
   * After any answer that it was saved, however late. `mine`: this form's own
   * draft is what was saved, so the form can close. `unrecorded`: earlier
   * unanswered ones that turned out not to be saved. `since`: this edit was
   * saved earlier, and someone has changed the product again.
   */
  onSaved: (product: ProductView, how: { mine: boolean; replayed: boolean; dataSetId: string; unrecorded: string[]; since?: boolean }) => void;
  onClose: () => void;
  /** Loads the product or list again: what is shown turned out to be old. Null if it couldn't. */
  onStale: () => Promise<{ product: ProductView | null } | null>;
};

/** What the form starts from. */
function newProductDraft(product: ProductView | null, categories: CategoryView[], dataSetId: string): ProductDraft {
  const values = initialValues(product, categories);
  return {
    values,
    base: values,
    version: product?.version ?? 0,
    categoryName: categories.find((c) => c.id === values.categoryId)?.name ?? "",
    dataSetId,
    sent: [],
    unsettled: [],
    missed: [],
    sending: null,
    problem: null,
    kept: false,
    name: product?.name ?? "",
  };
}

/**
 * An edit brought up to date with the product as it is now: a save that turns
 * out to be in place is settled. If someone changed the same field, the old
 * version stays, so saving asks first.
 */
export function editNow(draft: ProductDraft, product: ProductView, categories: CategoryView[]): ProductDraft {
  if (product.version <= draft.version) return draft;
  const latest = rebase(draft, initialValues(product, categories), product.version);
  return latest.clashes.length > 0 ? draft : latest.draft;
}

/**
 * Add or edit a product (W6). The level isn't here: it only changes through
 * movements, apart from an optional opening level for a new product. What is
 * typed lives in the draft store, so only Cancel and saving let go of it.
 */
export function ProductForm({ product, categories, dataSetId, draftKey, onSaved, onClose, onStale }: ProductFormProps) {
  const creating = product === null;
  const stored = useDraft(draftKey, readProductDraft);
  const mounted = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const toast = useToast();
  const ids = useId();

  /** The draft, brought up to date with the product and categories as they are now. */
  const read = (): ProductDraft => {
    const draft = peekDraft(draftKey, readProductDraft) ?? newProductDraft(product, categories, dataSetId);
    if (product) return editNow(draft, product, categories);
    if (draft.dataSetId !== dataSetId) {
      // After a reset the same id can be another category: follow the name.
      const categoryId = categories.find((c) => c.name === draft.categoryName)?.id ?? "";
      const base = draft.base.categoryId === draft.values.categoryId ? { ...draft.base, categoryId } : draft.base;
      return { ...draft, values: { ...draft.values, categoryId }, base, dataSetId };
    }
    return draft;
  };
  const patch = (next: Partial<ProductDraft>) => writeDraft(draftKey, { ...read(), ...next });
  const draft = read();
  const { values, problem } = draft;
  const saving = !!draft.sending;
  const errors: Partial<Record<Field, string>> = problem?.kind === "fields" ? problem.fields : {};
  const waiting = !saving && !problem ? unansweredIn(draft.unsettled, dataSetId) : null;
  const same = waiting !== null && waiting.content === contentOf(values, creating);
  const typed = isProductChanged(draft);

  useEffect(() => {
    mounted.current = true;
    // Edit replaces the button that opened it, so focus moves in here.
    if (!creating) document.getElementById(`${ids}-name`)?.focus();
    return () => {
      mounted.current = false;
      updateDraft(draftKey, readProductDraft, (d) => {
        const kept = isProductChanged(d);
        return kept || d.sending || d.unsettled.length > 0 || d.missed.length > 0 ? { ...d, kept } : null;
      });
    };
  }, [creating, draftKey, ids]);

  // The review notice took focus while it was smaller: show all of it, its buttons included.
  const asked = problem?.kind;
  useEffect(() => {
    if (asked === "clash" || asked === "reviewed") reveal(document.getElementById(`${ids}-review`));
  }, [asked, ids]);

  const set = (field: Field, value: string) => {
    const now = read();
    if (now.sending) return;
    const categoryName = field === "categoryId" ? (categories.find((c) => c.id === value)?.name ?? "") : now.categoryName;
    let problem = now.problem;
    if (problem?.kind === "form" || problem?.kind === "reviewed") problem = null;
    if (problem?.kind === "fields") {
      const { [field]: fixed, ...rest } = problem.fields;
      void fixed;
      problem = Object.keys(rest).length > 0 ? { kind: "fields", fields: rest } : null;
    }
    patch({ values: { ...now.values, [field]: value }, categoryName, problem });
  };
  const focusFirst = (fields: Partial<Record<Field, string>>) => {
    const first = ORDER.find((f) => fields[f]);
    if (first) document.getElementById(`${ids}-${first}`)?.focus();
  };
  /** An empty form. What was sent without an answer, or never saved, is remembered beside it, not forgotten. */
  const empty = () => {
    const { unsettled, missed } = read();
    writeDraft(draftKey, unsettled.length > 0 || missed.length > 0 ? { ...newProductDraft(product, categories, dataSetId), unsettled, missed } : null);
  };
  /** Fills in one sent earlier. After a reset its category's id may be another category's. */
  const putBack = (entry: Missed<Values>, missed: Missed<Values>[]) => {
    const categoryId = entry.dataSetId === dataSetId ? entry.input.categoryId : "";
    patch({ values: { ...entry.input, categoryId }, categoryName: categories.find((c) => c.id === categoryId)?.name ?? "", problem: null, missed });
  };
  const without = (id: string) => read().missed.filter((m) => m.id !== id);
  const clear = () => {
    empty();
    document.getElementById(`${ids}-name`)?.focus();
  };
  const cancel = () => {
    const now = read();
    // It can't be called back, so the user has to know. One still being sent says so when it is answered.
    const open = now.sending ? null : unansweredIn(now.unsettled, dataSetId);
    if (open) toast(`No answer came for ${open.label}. It may still have been ${creating ? "added" : "saved"}.`);
    empty();
    onClose();
  };

  /** Says why it wasn't saved: in the form if it is still this attempt's, else in a toast. */
  function refuse(error: ApiError, name: string, mine: boolean, unknown: boolean, told: Told) {
    // Another answer about the same request came first, and said it was saved.
    if (told === "saved" && mine) {
      if (creating) empty();
      else writeDraft(draftKey, null);
      if (mounted.current) onClose();
      return;
    }
    const fields: Partial<Record<Field, string>> = {};
    for (const f of ORDER) if (error.fields?.[f]) fields[f] = error.fields[f];
    let problem: FormProblem = { kind: "form", message: unknown ? `${error.message} ${unansweredText(creating)}` : error.message };
    if (error.status === 401) problem = { kind: "signed-out", message: "You've been signed out." };
    else if (error.code === "version_conflict") problem = { kind: "conflict", message: error.message };
    else if (error.code === "data_reset") problem = { kind: "reset", message: error.message };
    else if (error.code === "already_recorded") problem = { kind: "already", message: `${error.message} What you see here is different and isn't saved.`, again: null };
    else if (Object.keys(fields).length > 0) problem = { kind: "fields", fields };
    if (mine) updateDraft(draftKey, readProductDraft, (d) => ({ ...d, problem }));
    const tell = (text: string) => !told && toast(text);
    // Cancelled meanwhile: only here can the user hear that an earlier one was added.
    const earlier = error.code === "already_recorded" ? `${error.message} ` : "";
    if (!mine) tell(unknown ? `No answer for ${name}. It may have been saved.` : `${earlier}Not saved: ${name}.`);
    else if (!mounted.current) tell(`${unknown ? "No answer for" : "Not saved:"} ${name}. What you typed is kept.`);
    else if (mayMoveFocus(formRef.current)) focusFirst(fields);
    if (error.code === "already_recorded") void onStale();
  }

  async function send() {
    const now = read();
    if (now.sending) return;
    // Nothing to save: nothing is sent, and nothing is said to be saved.
    if (!creating && !isProductChanged(now) && now.unsettled.length === 0) return cancel();
    const checked = check(now.values, creating);
    if (Object.keys(checked.errors).length > 0) {
      writeDraft(draftKey, { ...now, problem: { kind: "fields", fields: checked.errors } });
      return focusFirst(checked.errors);
    }
    const fields = fieldsOf(now.values, checked);
    if (creating) {
      const opening = checked.openingLevel > 0 ? { openingLevel: checked.openingLevel } : {};
      const what = { content: contentOf(now.values, true) ?? "", label: `${fields.name} (${fields.sku})`, input: now.values, dataSetId };
      const { result, mine, unknown, told, unrecorded } = await submitDraft(draftKey, readProductDraft, now, what, (ids) => api.createProduct({ ...fields, ...opening, ...ids, dataSetId }));
      if (!result.ok) return refuse(result.error, fields.name, mine, unknown, told);
      if (mine) empty();
      return onSaved(result.data, { mine, replayed: !!result.data.replayed, dataSetId, unrecorded: unrecorded.map((o) => o.label) });
    }

    // What was sent is also kept as values, so the user's own save, once it shows
    // up, isn't taken for someone else's.
    const values = initialValues(fields, categories);
    const what = { content: contentOf(now.values, false) ?? "", label: fields.name, input: values, dataSetId };
    const attempt = (draft: ProductDraft, version: number) =>
      submitDraft(draftKey, readProductDraft, { ...draft, sent: [...now.sent, values] }, { ...what, version }, (ids) => api.updateProduct(product.id, { ...fields, version, ...ids, dataSetId }), { edit: true });
    let answer = await attempt(now, now.version);
    const conflict = !answer.result.ok && answer.result.error.code === "version_conflict" ? answer.result.error.current : undefined;
    const own = answer.mine && conflict && isOwnSave(now, initialValues(conflict, categories)) ? peekDraft(draftKey, readProductDraft) : null;
    // Refused only because of the user's own earlier save: this goes on top of it, as a new request.
    if (own && conflict) answer = await attempt(own, conflict.version);
    const { result, mine, unknown, told } = answer;
    if (result.ok) {
      if (mine) writeDraft(draftKey, null);
      const { data } = result;
      const since = !!data.replayed && ORDER.some((f) => !sameValue(f, initialValues(data, categories)[f], values[f]));
      return onSaved(data, { mine, replayed: !!data.replayed, dataSetId, unrecorded: [], since });
    }
    const { error } = result;
    // Review needs the earlier ones to tell the user's changes from others'.
    if (mine) updateDraft(draftKey, readProductDraft, (d) => ({ ...d, sent: unknown ? d.sent : d.unsettled.length > 0 || error.code === "version_conflict" ? now.sent : [] }));
    refuse(error, fields.name, mine, unknown, told);
  }

  /**
   * The latest product under the user's changes, which now count as made after
   * it. Review only reviews: focus stays on its notice, so another Enter saves
   * nothing, and where someone else changed the same field, saving waits until
   * the user has chosen.
   */
  async function review() {
    focusNotice(`${ids}-review`);
    const wasReset = problem?.kind === "reset";
    const latest = await onStale();
    const now = peekDraft(draftKey, readProductDraft);
    // Cancelled or sent again meanwhile: nothing left to review.
    if (!now || now.sending || now.problem !== problem) return;
    if (!latest) {
      const message = "Couldn't load the latest. Check your connection, then press Review again.";
      if (problem?.kind === "reset" || problem?.kind === "conflict") writeDraft(draftKey, { ...now, problem: { kind: problem.kind, message } });
      return;
    }
    // The id may be another product now: the edit is shown by leftover-entries.tsx, not applied.
    if (wasReset && !creating) return;
    if (creating || !latest.product) writeDraft(draftKey, reviewed(now));
    else {
      const base = initialValues(latest.product, categories);
      const { draft, clashes } = rebase(now, base, latest.product.version);
      const theirs = clashes.map((f) => `${PRODUCT_LABELS[f]} is now ${f === "categoryId" ? (categories.find((c) => c.id === base[f])?.name ?? "another category") : f === "unit" ? unitLabel(base[f] as Unit) : base[f]}`);
      const sent = draft.unsettled.length > 0 ? draft.sent : [];
      writeDraft(draftKey, theirs.length > 0 ? { ...draft, sent, problem: { kind: "clash", message: `Changed since you opened it: ${theirs.join("; ")}.`, fields: clashes } } : reviewed({ ...draft, sent }));
    }
  }

  /** Theirs in the fields both changed; the user's other changes stay. */
  function takeTheirs(fields: Field[]) {
    focusNotice(`${ids}-review`);
    const now = read();
    writeDraft(draftKey, reviewed({ ...now, values: { ...now.values, ...Object.fromEntries(fields.map((f) => [f, now.base[f]])) } }));
  }

  /** Enter and the save button. While the form asks something, only its notice's own buttons go on. */
  function submit() {
    if (problem?.kind === "already") focusNotice(`${ids}-already`);
    else if (problem?.kind === "conflict" || problem?.kind === "clash" || problem?.kind === "reset") focusNotice(`${ids}-review`);
    else void send();
  }

  const field = (name: Field, label: string, input: React.ReactNode, hint?: string) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`${ids}-${name}`}>{label}</Label>
      {input}
      {errors[name] ? (
        <p id={`${ids}-${name}-error`} className="text-sm text-destructive">
          {errors[name]}
        </p>
      ) : (
        hint && <p className="annotation text-muted-foreground">{hint}</p>
      )}
    </div>
  );
  const inputProps = (name: Field) => ({
    id: `${ids}-${name}`,
    value: values[name],
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${ids}-${name}-error` : undefined,
  });

  return (
    <form
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      {stored?.kept && typed && !saving && (
        <Notice role="note" message={same ? "Kept from earlier." : "Kept from earlier, not saved yet."}>
          {creating && (
            <NoticeButton quiet onClick={clear}>
              Clear
            </NoticeButton>
          )}
        </Notice>
      )}
      {field("name", "Name", <Input {...inputProps("name")} readOnly={saving} autoComplete="off" onChange={(e) => set("name", e.target.value)} className="h-11 rounded-xl text-base sm:text-sm" />)}
      <div className="grid grid-cols-2 gap-3">
        {field("sku", "SKU", <Input {...inputProps("sku")} readOnly={saving} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => set("sku", e.target.value)} className="annotation h-11 rounded-xl text-base uppercase" />)}
        {field(
          "categoryId",
          "Category",
          <NativeSelect {...inputProps("categoryId")} label="Category" onChange={(e) => set("categoryId", e.target.value)}>
            {!categories.some((c) => c.id === values.categoryId) && <option value="">Choose…</option>}
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>,
        )}
        {field(
          "unit",
          "Unit",
          <NativeSelect {...inputProps("unit")} label="Unit" onChange={(e) => set("unit", e.target.value)}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {unitLabel(u)}
              </option>
            ))}
          </NativeSelect>,
        )}
        {field(
          "unitCost",
          "Unit cost (KWD)",
          <Input {...inputProps("unitCost")} readOnly={saving} inputMode="decimal" autoComplete="off" placeholder="0.000" onChange={(e) => set("unitCost", e.target.value)} className="annotation h-11 rounded-xl text-base" />,
        )}
        {field(
          "reorderPoint",
          "Reorder point",
          <Input {...inputProps("reorderPoint")} readOnly={saving} inputMode="numeric" autoComplete="off" onChange={(e) => set("reorderPoint", e.target.value)} className="annotation h-11 rounded-xl text-base" />,
        )}
        {creating &&
          field(
            "openingLevel",
            "Opening level",
            <Input {...inputProps("openingLevel")} readOnly={saving} inputMode="numeric" autoComplete="off" placeholder="0" onChange={(e) => set("openingLevel", e.target.value)} className="annotation h-11 rounded-xl text-base" />,
            "Recorded as a delivery",
          )}
      </div>

      {/* One notice for the whole review, so it can hold focus from Review to the choice. */}
      {(problem?.kind === "conflict" || problem?.kind === "reset" || problem?.kind === "clash" || problem?.kind === "reviewed") && (
        <Notice
          role="alert"
          id={`${ids}-review`}
          message={problem.kind === "clash" || problem.kind === "reviewed" ? problem.message : problem.kind === "reset" && !creating ? `${problem.message} What you typed is kept.` : `${problem.message} Review shows the latest, keeping your changes.`}
        >
          {problem.kind === "clash" ? (
            <>
              <NoticeButton
                onClick={() => {
                  saveRef.current?.focus();
                  void send();
                }}
              >
                Replace with mine
              </NoticeButton>
              <NoticeButton quiet onClick={() => takeTheirs(problem.fields)}>
                Use theirs
              </NoticeButton>
            </>
          ) : (
            problem.kind !== "reviewed" && <NoticeButton onClick={() => void review()}>Review</NoticeButton>
          )}
        </Notice>
      )}
      {problem?.kind === "already" && (
        <Notice role="alert" id={`${ids}-already`} message={problem.message}>
          <NoticeButton
            onClick={() => {
              saveRef.current?.focus();
              void send();
            }}
          >
            Add this too
          </NoticeButton>
          <NoticeButton quiet onClick={clear}>
            Discard it
          </NoticeButton>
        </Notice>
      )}
      <MissedEntries
        entries={draft.missed}
        said="added"
        onPutBack={!typed && !saving && problem?.kind !== "already" ? (entry) => putBack(entry, without(entry.id)) : undefined}
        onDismiss={(entry) => patch({ missed: without(entry.id) })}
      />
      {waiting && same && (
        <p ref={reveal} role="alert" className="text-sm text-destructive">
          No answer came last time. {unansweredText(creating)}
        </p>
      )}
      {waiting && !same && (
        <Notice role="note" message={`No answer came for ${waiting.label}. It may have been ${creating ? "added" : "saved"}.${typed ? (creating ? " Add product checks that first." : " Save changes settles that too.") : ""}`}>
          {!typed && creating && (
            <NoticeButton
              onClick={() => {
                focusHeading();
                putBack(waiting, draft.missed);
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

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className="h-11 rounded-xl" onClick={cancel}>
          Cancel
        </Button>
        <Button ref={saveRef} type="submit" className="h-11 min-w-32 rounded-xl" disabled={saving || problem?.kind === "conflict"} focusableWhenDisabled>
          {saving ? "Saving…" : creating ? "Add product" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
