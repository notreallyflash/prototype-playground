// @ts-check
// What can be selected in the preview: every element, the variants each
// component comes in, and what the kit gives them. The selectors match the
// kit's own markup, so the exported CSS works on Nightwire as well.
/** @import { PartId } from "../../../components/nightwire/look.mjs" */
/** @import { ElementInfo, Prop, Style, Variant } from "./types" */

/** @type {Record<PartId, { one: string, many: string }>} */
export const PART_NAMES = {
  row: { one: "Task row", many: "Task rows" },
  button: { one: "Button", many: "Buttons" },
  field: { one: "Text field", many: "Text fields" },
  chip: { one: "Filter", many: "Filters" },
  option: { one: "Option", many: "Options" },
  check: { one: "Checkbox", many: "Checkboxes" },
  block: { one: "Week block", many: "Week blocks" },
};
export const PART_IDS = /** @type {PartId[]} */ (Object.keys(PART_NAMES));

/** @param {PartId} part */
export const partSelector = (part) => `[data-part="${part}"]`;

/** Components of one kind that the kit colours differently. @type {Record<PartId, Variant[]>} */
export const VARIANTS = {
  row: [],
  field: [],
  button: [
    { id: "button.solid", label: "Solid", selector: `[data-part="button"][class*="[--fill:var(--primary)]"]:not(:disabled)`, base: { fill: "accent", line: "accent", text: "ink", weight: 700 } },
    { id: "button.danger", label: "Danger", selector: `[data-part="button"][class*="var(--destructive)_10%"]:not(:disabled)`, base: { text: "overdue" } },
    { id: "button.outline", label: "Outline", selector: `[data-part="button"][class*="[--line:var(--input)]"]:not(:disabled)`, base: { fill: "ground", text: "text" } },
    { id: "button.disabled", label: "Disabled", selector: `[data-part="button"]:disabled`, base: { fill: "muted", line: "muted", text: "quiet", weight: 700 } },
  ],
  chip: [
    { id: "chip.on", label: "Selected", selector: `[data-part="chip"][aria-pressed="true"]`, base: { fill: "ground", text: "text", lineWidth: 2 } },
    { id: "chip.off", label: "Unselected", selector: `[data-part="chip"][aria-pressed="false"]`, base: { fill: "ground", text: "quiet", line: "line" } },
  ],
  option: [
    { id: "option.on", label: "Selected", selector: `[data-part="option"]:has(:checked)`, base: { fill: "ground", text: "text", lineWidth: 2 } },
    { id: "option.off", label: "Unselected", selector: `[data-part="option"]:not(:has(:checked))`, base: { fill: "ground", text: "quiet", line: "line" } },
  ],
  check: [
    { id: "check.off", label: "Open", selector: `[aria-checked="false"] > [data-part="check"]`, base: { fill: "panel" } },
    { id: "check.on", label: "Done", selector: `[aria-checked="true"] > [data-part="check"]`, base: { fill: "accent", text: "ink" } },
  ],
  block: [
    { id: "block.late", label: "Overdue", selector: `[data-part="block"][class*="[--fill:var(--destructive)]"]`, base: { fill: "overdue", line: "overdue" } },
    { id: "block.high", label: "High", selector: `[data-part="block"][class*="[--fill:var(--primary)]"]`, base: { fill: "accent", glow: 8 } },
    { id: "block.medium", label: "Medium", selector: `[data-part="block"][class*="[--fill:var(--ion)]"]`, base: { fill: "medium", line: "medium" } },
    { id: "block.low", label: "Low", selector: `[data-part="block"][class*="[--fill:var(--background)]"]`, base: { fill: "ground", line: "quiet" } },
  ],
};

/** What the kit gives each component before anything is changed here. @type {Record<PartId, Style>} */
export const BASE = {
  row: { fontSize: 16, weight: 500, tracking: 0, caps: false, padX: 4, gap: 0, fill: "panel", text: "text", line: "panel", lineWidth: 1, glow: 0, shadow: 0 },
  button: { fontSize: 16, weight: 500, tracking: 0, caps: false, minWidth: 48, padX: 20, gap: 8, lineWidth: 1, glow: 0, shadow: 0 },
  field: { fontSize: 16, weight: 500, tracking: 0, caps: false, padX: 12, fill: "panel", text: "text", lineWidth: 1, glow: 0, shadow: 0 },
  chip: { fontSize: 14, weight: 500, tracking: 0, caps: false, minWidth: 44, padX: 12, lineWidth: 1, glow: 0, shadow: 0 },
  option: { fontSize: 14, weight: 500, tracking: 0, caps: false, lineWidth: 1, glow: 0, shadow: 0 },
  check: { lineWidth: 2, glow: 0, shadow: 0 },
  block: { lineWidth: 1, glow: 0, shadow: 0 },
};

/** Where a component's words are, when they aren't directly in it. @type {Partial<Record<PartId, string>>} */
export const TEXT_IN = { row: " > div > span:first-child", field: " input" };

/** @type {(part: PartId, zone: string, items: [id: string, label: string][], inner?: string) => ElementInfo[]} */
const siblings = (part, zone, items, inner = "") =>
  items.map(([id, label], index) => ({ id: `${part}.${id}`, part, label, selector: `[data-zone="${zone}"] > :nth-child(${index + 1})${inner}` }));

/** @type {[string, string][]} */
const TASKS = [["keys", "Rotate the staging API keys"], ["relay", "Trace the packet loss"], ["start", "Cut the cold start"], ["access", "Review access"], ["vpn", "Patch the VPN gateway"]];

/** In the order the preview shows them. @type {ElementInfo[]} */
export const ELEMENTS = [
  ...VARIANTS.block.map(({ id, label, selector }) => ({ id, part: /** @type {const} */ ("block"), label, selector, variant: id })),
  { id: "field.add", part: "field", label: "New task", selector: `[data-zone="add"] > [data-part="field"]` },
  { id: "button.add", part: "button", label: "Add", selector: `[data-zone="add"] > [data-part="button"]` },
  ...siblings("chip", "filter", [["all", "All"], ["infra", "#infra"], ["security", "#security"]]).map((chip) => ({ ...chip, selector: chip.selector.replace("] >", "] > [role=group] >") })),
  ...siblings("row", "tasks", TASKS),
  ...siblings("check", "tasks", TASKS, ` ${partSelector("check")}`),
  ...siblings("option", "choice", [["high", "High"], ["medium", "Medium"], ["low", "Low"]]).map((option) => ({ ...option, selector: option.selector.replace("] >", "] fieldset > div >") })),
  ...siblings("button", "actions", [["save", "Save"], ["delete", "Delete"], ["show", "Show all"], ["disabled", "Disabled"]]),
];

/** On screen at every size, so the page opens with something to edit. */
export const DEFAULT_ELEMENT = "button.add";

/** @param {string | null} id */
export const elementById = (id) => ELEMENTS.find((element) => element.id === id) ?? null;

/** Colours and border width say what state or role a component is in, so where there are variants they belong to one. @type {ReadonlySet<Prop>} */
export const VARIANT_PROPS = new Set(/** @type {Prop[]} */ (["fill", "text", "line", "lineWidth"]));
