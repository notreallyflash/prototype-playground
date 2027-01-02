import type { Operation } from "./operations.mjs";
import type { RecordForm } from "./record.mjs";

export type { Operation };
export type ProductValues = { name: string; sku: string; categoryId: string; unit: string; unitCost: string; reorderPoint: string; openingLevel: string };

/** What a form has to say, and what it offers to do about it. */
export type FormProblem =
  | { kind: "fields"; fields: Record<string, string> }
  | { kind: "conflict" | "reviewed" | "reset" | "signed-out" | "form"; message: string }
  /** Someone else changed the same fields: only a button of its own replaces theirs. Kept until then. */
  | { kind: "clash"; message: string; fields: (keyof ProductValues)[] }
  /** Someone else renamed the category meanwhile; the same. */
  | { kind: "renamed"; message: string; name: string; version: number }
  /**
   * An earlier request was recorded. `again` is its entry, when the form held nothing else.
   * `left`: the answer came after Sign out was pressed, so nothing else may have been read; the page says it too.
   */
  | { kind: "already"; message: string; again: RecordForm | null; left?: boolean };

/** An unanswered entry that turned out never to have been recorded: news until the user deals with it. */
export type Missed<I> = Pick<Operation<I>, "id" | "label" | "input" | "dataSetId">;

/**
 * Every draft: `sending` is the attempt being answered, if any. An answer
 * changes the draft, closes its form or moves focus only while it is still
 * that attempt; a draft cancelled or begun again since is not its business.
 */
type Sending = { sending: string | null; problem: FormProblem | null };
/** A draft whose requests are kept until they are settled (operations.mjs). */
type Requests<I> = Sending & { unsettled: Operation<I>[] };
/** A draft of something new. An edit has no `missed`: only its latest version was wanted. */
type Creating<I> = Requests<I> & { missed: Missed<I>[] };

export type RecordDraft = Creating<RecordForm> & {
  form: RecordForm;
  /** typed in an earlier visit to the form */
  kept: boolean;
  /** the product when this was typed, to say whose it is */
  name: string;
  sku: string;
};
export type ProductDraft = Creating<ProductValues> & {
  values: ProductValues;
  /** what the form started from, to tell the user's changes from others' */
  base: ProductValues;
  version: number;
  /** what edits without an answer would set: any of them may be in place */
  sent: ProductValues[];
  /** the chosen category by name: after a reset its id may be another category's */
  categoryName: string;
  dataSetId: string;
  kept: boolean;
  name: string;
};
export type NewCategoryDraft = Creating<string> & { text: string };
/**
 * A rename: the new name, and the name and version it was typed over. `editing`
 * is false once cancelled, when only unanswered renames are still kept.
 */
export type CategoryDraft = Requests<string> & { text: string; name: string; version: number; editing: boolean };

export const PRODUCT_FIELDS: readonly (keyof ProductValues)[];
export const PRODUCT_LABELS: Record<keyof ProductValues, string>;
export function recordKey(dataSetId: string, productId: string): string;
export function editKey(dataSetId: string, productId: string): string;
export function categoryKey(dataSetId: string, categoryId: string): string;
export const NEW_PRODUCT_KEY: string;
export const NEW_CATEGORY_KEY: string;
export function parseKey(key: string): { kind: "record" | "edit" | "category"; dataSetId: string; id: string } | null;
export function isRecordTyped(form: RecordForm): boolean;
export function sameValue(field: keyof ProductValues, a: string, b: string): boolean;
export function isProductChanged(draft: ProductDraft): boolean;
export function rebase(draft: ProductDraft, latest: ProductValues, version: number): { draft: ProductDraft; clashes: (keyof ProductValues)[] };
export function isOwnSave(draft: ProductDraft, latest: ProductValues): boolean;
export function describeEntry(form: RecordForm): string;
export function describeEdit(draft: ProductDraft): string;
export function readRecordDraft(raw: unknown): RecordDraft | null;
export function readProductDraft(raw: unknown): ProductDraft | null;
export function readNewCategory(raw: unknown): NewCategoryDraft | null;
export function readCategoryDraft(raw: unknown): CategoryDraft | null;
export function toStored(draft: object): object;
