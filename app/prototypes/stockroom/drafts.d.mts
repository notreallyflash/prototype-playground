import type { RecordForm } from "./record.mjs";

export type FormProblem =
  | { kind: "field"; field: "amount" | "note"; message: string }
  | { kind: "conflict" | "reset" | "already" | "signed-out" | "form"; message: string };

type Sending = {
  /** One id per intended operation. Kept until an answer says it was saved, whatever is edited meanwhile. */
  requestId: string | null;
  /** The last send got no answer, so it may have been saved. */
  unanswered: boolean;
  saving: boolean;
  problem: FormProblem | null;
  /** the product's name when this was typed, to say whose it is */
  name: string;
};

export type RecordDraft = Sending & { form: RecordForm; sku: string };

export type ProductValues = { name: string; sku: string; categoryId: string; unit: string; unitCost: string; reorderPoint: string; openingLevel: string };
export type ProductDraft = Sending & {
  values: ProductValues;
  /** what the form started from, to tell the user's changes from others' */
  base: ProductValues;
  version: number;
  /** the chosen category by name: after a reset its id may be another category's */
  categoryName: string;
  dataSetId: string;
};
export type NewCategoryDraft = { text: string; requestId: string | null };
/** A rename: the new name, and the name and version it was typed over. */
export type CategoryDraft = { text: string; name: string; version: number };

export const PRODUCT_FIELDS: readonly (keyof ProductValues)[];
export const PRODUCT_LABELS: Record<keyof ProductValues, string>;
export function recordKey(dataSetId: string, productId: string): string;
export function editKey(dataSetId: string, productId: string): string;
export function categoryKey(dataSetId: string, categoryId: string): string;
export const NEW_PRODUCT_KEY: string;
export const NEW_CATEGORY_KEY: string;
export function parseKey(key: string): { kind: "record" | "edit" | "category"; dataSetId: string; id: string } | null;
export function isUnanswered(error: { status: number; code: string }): boolean;
export function staysUnanswered(error: { status: number; code: string }, before: boolean): boolean;
export function isRecordTyped(form: RecordForm): boolean;
export function isProductChanged(draft: ProductDraft): boolean;
export function rebase(values: ProductValues, base: ProductValues, latest: ProductValues): { values: ProductValues; clash: boolean };
export function describeEntry(form: RecordForm): string;
export function describeEdit(draft: ProductDraft): string;
export function readRecordDraft(raw: unknown): RecordDraft | null;
export function readProductDraft(raw: unknown): ProductDraft | null;
export function readNewCategory(raw: unknown): NewCategoryDraft | null;
export function readCategoryDraft(raw: unknown): CategoryDraft | null;
export function toStored<T extends object>(draft: T): object;
