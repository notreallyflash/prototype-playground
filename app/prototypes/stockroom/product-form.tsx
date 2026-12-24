"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, newRequestId } from "./api-client";
import { LIMITS, SKU_PATTERN, UNITS } from "./data.mjs";
import { peekDraft, useDraft, writeDraft } from "./draft-store";
import { isProductChanged, isUnanswered, PRODUCT_FIELDS as ORDER, readProductDraft, rebase, staysUnanswered, type FormProblem, type ProductDraft, type ProductValues } from "./drafts.mjs";
import { parsePounds, parseWhole, penceToInput, unitLabel } from "./format.mjs";
import { Notice, NoticeButton, reveal, SignInLink } from "./form-problem";
import { useToast } from "./toast";
import { NativeSelect } from "./toolbar";
import type { CategoryView, ProductView, Unit } from "./types.mjs";

type Field = keyof ProductValues;
type Values = ProductValues;

const unansweredText = (creating: boolean) => `It may have been saved. Press ${creating ? "Add product" : "Save changes"} again to check${creating ? ": it won't be added twice" : ""}.`;

function initialValues(product: ProductView | null, categories: CategoryView[]): Values {
  return {
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    categoryId: product?.categoryId ?? categories[0]?.id ?? "",
    unit: product?.unit ?? "each",
    unitCost: product ? penceToInput(product.unitCost) : "",
    reorderPoint: product ? String(product.reorderPoint) : "",
    openingLevel: "",
  };
}

/** Checks what can be checked here; the server checks everything again. */
function check(values: Values, creating: boolean) {
  const errors: Partial<Record<Field, string>> = {};
  if (!values.name.trim()) errors.name = "Name is required.";
  else if (values.name.trim().length > LIMITS.nameLength) errors.name = `Name can be at most ${LIMITS.nameLength} characters.`;
  if (!SKU_PATTERN.test(values.sku.trim().toUpperCase())) errors.sku = "SKU: 3–20 letters, digits or hyphens, starting with a letter or digit.";
  if (!values.categoryId) errors.categoryId = "Choose a category.";
  const unitCost = parsePounds(values.unitCost);
  if (unitCost === null || unitCost > LIMITS.maxUnitCost) errors.unitCost = "Enter pounds and pence, such as 2.35.";
  const reorderPoint = parseWhole(values.reorderPoint, LIMITS.maxReorderPoint);
  if (reorderPoint === null) errors.reorderPoint = "Enter a whole number, 0 or more.";
  const openingLevel = values.openingLevel.trim() === "" ? 0 : parseWhole(values.openingLevel, LIMITS.maxQuantity);
  if (creating && openingLevel === null) errors.openingLevel = "Enter a whole number, 0 or more.";
  return { errors, unitCost: unitCost ?? 0, reorderPoint: reorderPoint ?? 0, openingLevel: openingLevel ?? 0 };
}

type ProductFormProps = {
  /** null to add a product */
  product: ProductView | null;
  categories: CategoryView[];
  dataSetId: string;
  /** Where the draft is kept (draft-store.ts). */
  draftKey: string;
  onSaved: (product: ProductView) => void;
  onCancel: () => void;
  /** Loads the product or list again: what is shown turned out to be old. */
  onStale: () => Promise<ProductView | null>;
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
    requestId: null,
    unanswered: false,
    saving: false,
    problem: null,
    name: product?.name ?? "",
  };
}

/**
 * Add or edit a product (W6). The level isn't here: it only changes through
 * movements, apart from an optional opening level for a new product. What is
 * typed lives in the draft store, so only Cancel and saving let go of it.
 */
export function ProductForm({ product, categories, dataSetId, draftKey, onSaved, onCancel, onStale }: ProductFormProps) {
  const creating = product === null;
  const stored = useDraft(draftKey, readProductDraft);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [kept, setKept] = useState(() => !!stored && isProductChanged(stored));
  const mounted = useRef(false);
  const saveRef = useRef<HTMLButtonElement>(null);
  const toast = useToast();
  const ids = useId();

  /** The draft, brought up to date with the product and categories as they are now. */
  const read = (): ProductDraft => {
    const draft = peekDraft(draftKey, readProductDraft) ?? newProductDraft(product, categories, dataSetId);
    if (product && product.version > draft.version) {
      const latest = initialValues(product, categories);
      const { values, clash } = rebase(draft.values, draft.base, latest);
      // Someone changed the same field: leave the old version, so saving asks first.
      return clash ? draft : { ...draft, values, base: latest, version: product.version };
    }
    if (creating && draft.dataSetId !== dataSetId) {
      // After a reset the same id can be another category: follow the name.
      const categoryId = categories.find((c) => c.name === draft.categoryName)?.id ?? "";
      const base = draft.base.categoryId === draft.values.categoryId ? { ...draft.base, categoryId } : draft.base;
      return { ...draft, values: { ...draft.values, categoryId }, base, dataSetId };
    }
    return draft;
  };
  const patch = (next: Partial<ProductDraft>) => writeDraft(draftKey, { ...read(), ...next });
  const draft = read();
  const { values, saving } = draft;
  const problem = draft.problem ?? (draft.unanswered && !saving ? { kind: "form" as const, message: `No answer came last time. ${unansweredText(creating)}` } : null);

  useEffect(() => {
    mounted.current = true;
    // Edit replaces the button that opened it, so focus moves in here.
    if (!creating) document.getElementById(`${ids}-name`)?.focus();
    return () => {
      mounted.current = false;
      const left = peekDraft(draftKey, readProductDraft);
      if (left && !left.saving && !left.unanswered && !isProductChanged(left)) writeDraft(draftKey, null);
    };
  }, [creating, draftKey, ids]);

  const set = (field: Field, value: string) => {
    const now = read();
    if (now.saving) return;
    const categoryName = field === "categoryId" ? (categories.find((c) => c.id === value)?.name ?? "") : now.categoryName;
    patch({ values: { ...now.values, [field]: value }, categoryName });
    setErrors((e) => ({ ...e, [field]: undefined }));
  };
  const showErrors = (next: Partial<Record<Field, string>>) => {
    setErrors(next);
    const first = ORDER.find((f) => next[f]);
    if (first) document.getElementById(`${ids}-${first}`)?.focus();
  };
  const clear = () => {
    writeDraft(draftKey, null);
    setErrors({});
    setKept(false);
    document.getElementById(`${ids}-name`)?.focus();
  };

  async function send(another = false) {
    const now = read();
    if (now.saving) return;
    const checked = check(now.values, creating);
    if (Object.keys(checked.errors).length > 0) return showErrors(checked.errors);
    const requestId = (another ? null : now.requestId) ?? newRequestId();
    writeDraft(draftKey, { ...now, requestId, saving: true, problem: null });
    const fields = {
      name: now.values.name.trim(),
      sku: now.values.sku.trim().toUpperCase(),
      categoryId: now.values.categoryId,
      unit: now.values.unit as Unit,
      unitCost: checked.unitCost,
      reorderPoint: checked.reorderPoint,
    };
    const result = creating
      ? await api.createProduct({ ...fields, ...(checked.openingLevel > 0 ? { openingLevel: checked.openingLevel } : {}), requestId, dataSetId })
      : await api.updateProduct(product.id, { ...fields, version: now.version, dataSetId });
    if (result.ok) {
      writeDraft(draftKey, null);
      onSaved(result.data);
      return;
    }

    const { error } = result;
    const unanswered = isUnanswered(error);
    const wrong: Partial<Record<Field, string>> = {};
    for (const f of ORDER) if (error.fields?.[f]) wrong[f] = error.fields[f];
    const onFields = Object.keys(wrong).length > 0;
    let problem: FormProblem | null = onFields ? null : { kind: "form", message: unanswered ? `${error.message} ${unansweredText(creating)}` : error.message };
    if (error.status === 401) problem = { kind: "signed-out", message: "You've been signed out." };
    else if (error.code === "version_conflict") problem = { kind: "conflict", message: error.message };
    else if (error.code === "data_reset") problem = { kind: "reset", message: error.message };
    else if (error.code === "already_recorded") problem = { kind: "already", message: `${error.message} What you see here isn't saved.` };
    writeDraft(draftKey, { ...now, requestId, saving: false, unanswered: staysUnanswered(error, now.unanswered), problem });
    if (!mounted.current) return toast(`${unanswered ? "No answer for" : "Not saved:"} ${now.values.name.trim()}. What you typed is kept.`);
    if (onFields) showErrors(wrong);
    if (error.code === "already_recorded") void onStale();
  }

  /** The latest product under the user's changes, which now count as made after it. */
  async function review() {
    const wasReset = read().problem?.kind === "reset";
    const latest = await onStale();
    // The id may be another product now: the edit is shown by leftover-entries.tsx, not applied.
    if (wasReset && !creating) return;
    if (latest) {
      const now = read();
      const base = initialValues(latest, categories);
      writeDraft(draftKey, { ...now, values: rebase(now.values, now.base, base).values, base, version: latest.version, problem: null });
    } else if (creating) patch({ problem: null });
    saveRef.current?.focus();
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
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      {kept && stored && isProductChanged(stored) && !saving && (
        <Notice role="note" message="Kept from earlier, not saved yet.">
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
          "Unit cost (£)",
          <Input {...inputProps("unitCost")} readOnly={saving} inputMode="decimal" autoComplete="off" placeholder="0.00" onChange={(e) => set("unitCost", e.target.value)} className="annotation h-11 rounded-xl text-base" />,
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

      {(problem?.kind === "conflict" || problem?.kind === "reset") && (
        <Notice role="alert" message={problem.kind === "reset" && !creating ? `${problem.message} What you typed is kept.` : `${problem.message} Review shows the latest, keeping your changes.`}>
          <NoticeButton onClick={() => void review()}>Review</NoticeButton>
        </Notice>
      )}
      {problem?.kind === "already" && (
        <Notice role="alert" message={problem.message}>
          <NoticeButton onClick={() => void send(true)}>Add this too</NoticeButton>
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

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className="h-11 rounded-xl" onClick={onCancel}>
          Cancel
        </Button>
        <Button ref={saveRef} type="submit" className="h-11 min-w-32 rounded-xl" disabled={saving || problem?.kind === "conflict"} focusableWhenDisabled>
          {saving ? "Saving…" : creating ? "Add product" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
