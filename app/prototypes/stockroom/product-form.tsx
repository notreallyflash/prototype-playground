"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, type ApiError } from "./api-client";
import { LIMITS, SKU_PATTERN, UNITS } from "./data.mjs";
import { parsePounds, penceToInput, unitLabel } from "./format.mjs";
import { NativeSelect } from "./toolbar";
import type { CategoryView, ProductView, Unit } from "./types.mjs";

type Field = "name" | "sku" | "categoryId" | "unit" | "unitCost" | "reorderPoint" | "openingLevel";
const ORDER: Field[] = ["name", "sku", "categoryId", "unit", "unitCost", "reorderPoint", "openingLevel"];

type Values = Record<Field, string>;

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

const wholeNumber = (text: string, max: number) => (/^\d{1,6}$/.test(text.trim()) && Number(text) <= max ? Number(text) : null);

/** Checks what can be checked here; the server checks everything again. */
function check(values: Values, creating: boolean) {
  const errors: Partial<Record<Field, string>> = {};
  if (!values.name.trim()) errors.name = "Name is required.";
  else if (values.name.trim().length > LIMITS.nameLength) errors.name = `Name can be at most ${LIMITS.nameLength} characters.`;
  if (!SKU_PATTERN.test(values.sku.trim().toUpperCase())) errors.sku = "SKU: 3–20 letters, digits or hyphens, starting with a letter or digit.";
  if (!values.categoryId) errors.categoryId = "Choose a category.";
  const unitCost = parsePounds(values.unitCost);
  if (unitCost === null || unitCost > LIMITS.maxUnitCost) errors.unitCost = "Enter pounds and pence, such as 2.35.";
  const reorderPoint = wholeNumber(values.reorderPoint, LIMITS.maxReorderPoint);
  if (reorderPoint === null) errors.reorderPoint = "Enter a whole number, 0 or more.";
  const openingLevel = values.openingLevel.trim() === "" ? 0 : wholeNumber(values.openingLevel, LIMITS.maxQuantity);
  if (creating && openingLevel === null) errors.openingLevel = "Enter a whole number, 0 or more.";
  return { errors, unitCost: unitCost ?? 0, reorderPoint: reorderPoint ?? 0, openingLevel: openingLevel ?? 0 };
}

type ProductFormProps = {
  /** null to add a product */
  product: ProductView | null;
  categories: CategoryView[];
  onSaved: (product: ProductView) => void;
  onCancel: () => void;
};

/**
 * Add or edit a product (W6). The level isn't here: it only changes through
 * movements, apart from an optional opening level for a new product.
 */
export function ProductForm({ product, categories, onSaved, onCancel }: ProductFormProps) {
  const creating = product === null;
  const [values, setValues] = useState<Values>(() => initialValues(product, categories));
  // What the form started from, to tell the user's changes from others' on Review.
  const [base, setBase] = useState<Values>(values);
  const [version, setVersion] = useState(product?.version ?? 0);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [problem, setProblem] = useState<{ kind: "conflict" | "form" | "signed-out"; message: string; current?: ProductView } | null>(null);
  const [saving, setSaving] = useState(false);
  const ids = useId();

  const set = (field: Field, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };
  const showErrors = (next: Partial<Record<Field, string>>) => {
    setErrors(next);
    const first = ORDER.find((f) => next[f]);
    if (first) document.getElementById(`${ids}-${first}`)?.focus();
  };

  function fromServer(error: ApiError) {
    if (error.status === 401) return setProblem({ kind: "signed-out", message: "You've been signed out." });
    if (error.code === "version_conflict") return setProblem({ kind: "conflict", message: error.message, current: error.current });
    const fields: Partial<Record<Field, string>> = {};
    for (const f of ORDER) if (error.fields?.[f]) fields[f] = error.fields[f];
    if (Object.keys(fields).length > 0) showErrors(fields);
    else setProblem({ kind: "form", message: error.message });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const checked = check(values, creating);
    if (Object.keys(checked.errors).length > 0) return showErrors(checked.errors);
    setSaving(true);
    setProblem(null);
    const fields = {
      name: values.name.trim(),
      sku: values.sku.trim().toUpperCase(),
      categoryId: values.categoryId,
      unit: values.unit as Unit,
      unitCost: checked.unitCost,
      reorderPoint: checked.reorderPoint,
    };
    const result = creating
      ? await api.createProduct({ ...fields, ...(checked.openingLevel > 0 ? { openingLevel: checked.openingLevel } : {}) })
      : await api.updateProduct(product.id, { ...fields, version });
    setSaving(false);
    if (result.ok) onSaved(result.data);
    else fromServer(result.error);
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {field("name", "Name", <Input {...inputProps("name")} autoComplete="off" onChange={(e) => set("name", e.target.value)} className="h-11 rounded-xl text-base sm:text-sm" />)}
      <div className="grid grid-cols-2 gap-3">
        {field("sku", "SKU", <Input {...inputProps("sku")} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => set("sku", e.target.value)} className="annotation h-11 rounded-xl text-base uppercase" />)}
        {field(
          "categoryId",
          "Category",
          <NativeSelect {...inputProps("categoryId")} label="Category" onChange={(e) => set("categoryId", e.target.value)}>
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
          <Input {...inputProps("unitCost")} inputMode="decimal" autoComplete="off" placeholder="0.00" onChange={(e) => set("unitCost", e.target.value)} className="annotation h-11 rounded-xl text-base" />,
        )}
        {field(
          "reorderPoint",
          "Reorder point",
          <Input {...inputProps("reorderPoint")} inputMode="numeric" autoComplete="off" onChange={(e) => set("reorderPoint", e.target.value)} className="annotation h-11 rounded-xl text-base" />,
        )}
        {creating &&
          field(
            "openingLevel",
            "Opening level",
            <Input {...inputProps("openingLevel")} inputMode="numeric" autoComplete="off" placeholder="0" onChange={(e) => set("openingLevel", e.target.value)} className="annotation h-11 rounded-xl text-base" />,
            "Recorded as a delivery",
          )}
      </div>

      {problem?.kind === "conflict" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
          <p className="text-sm">{problem.message} Review shows the latest, keeping your changes.</p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => {
              const current = problem.current;
              if (current) {
                // Take the latest for every field the user didn't change; keep what they typed.
                const latest = initialValues(current, categories);
                setValues((v) => {
                  const merged = { ...v };
                  for (const f of ORDER) if (v[f] === base[f]) merged[f] = latest[f];
                  return merged;
                });
                setBase(latest);
                setVersion(current.version);
              }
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

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className="h-11 rounded-xl" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="h-11 min-w-32 rounded-xl" disabled={saving || problem?.kind === "conflict"}>
          {saving ? "Saving…" : creating ? "Add product" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
