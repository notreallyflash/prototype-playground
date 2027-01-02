// @ts-check
// The design on top of Nightwire's look: reading, changing and checking it.
import { CORNER_RANGE, DEFAULT_LOOK, FONTS, PARTS, RANGES, sanitizeLook } from "../../../components/nightwire/look.mjs";
import { BASE, ELEMENTS, PART_IDS, VARIANTS, VARIANT_PROPS } from "./elements.mjs";
/** @import { Look, Part, PartId, Range } from "../../../components/nightwire/look.mjs" */
/** @import { Colour, ColourProp, Design, Doc, NumberProp, Prop, SavedLook, Scope, Style, TokenId } from "./types" */

/** @type {Design} */
export const EMPTY_DESIGN = { all: {}, variant: {}, one: {} };
/** @type {Doc} */
export const DEFAULT_DOC = { look: DEFAULT_LOOK, design: EMPTY_DESIGN, start: DEFAULT_LOOK };
export const MAX_SAVED = 12;
export const MAX_NAME = 24;

/** @type {Record<TokenId, { label: string, css: string }>} */
export const TOKENS = {
  accent: { label: "Accent", css: "var(--primary)" },
  ink: { label: "Ink on accent", css: "var(--primary-foreground)" },
  text: { label: "Text", css: "var(--foreground)" },
  quiet: { label: "Quiet text", css: "var(--muted-foreground)" },
  ground: { label: "Background", css: "var(--background)" },
  panel: { label: "Panel", css: "var(--card)" },
  muted: { label: "Muted", css: "var(--muted)" },
  line: { label: "Line", css: "var(--border)" },
  medium: { label: "Medium priority", css: "var(--ion)" },
  overdue: { label: "Overdue", css: "var(--destructive)" },
};

/** @type {ColourProp[]} */
const COLOURS = ["fill", "text", "line"];
/** @type {NumberProp[]} */
const NUMBERS = ["size", "corner", "minWidth", "fontSize", "tracking", "padX", "gap", "lineWidth", "glow", "shadow"];
const HEX = /^#[0-9a-f]{6}$/;

/** The limits of a number, in px. Null when the component doesn't have it. @param {PartId} part @param {NumberProp} prop @returns {Range | null} */
export function rangeOf(part, prop) {
  if (prop === "size") return PARTS[part].size;
  if (prop === "corner") return CORNER_RANGE;
  if (!(prop in BASE[part])) return null;
  switch (prop) {
    case "minWidth": return { min: BASE[part].minWidth ?? 44, max: 240, step: 4 };
    // Under 16px, a phone zooms in when the field is pressed.
    case "fontSize": return { min: part === "field" ? 16 : 12, max: part === "row" ? 28 : 24, step: 1 };
    case "tracking": return { min: -0.5, max: 4, step: 0.1 };
    case "padX": return { min: 0, max: 48, step: 1 };
    case "gap": return { min: 0, max: 24, step: 1 };
    case "lineWidth": return { min: 0, max: part === "check" || part === "block" ? 4 : 6, step: 1 };
    default: return { min: 0, max: 24, step: 1 };
  }
}

/** @param {number} value @param {Range} range */
export const snap = (value, { min, max, step }) => Number((Math.round(Math.min(max, Math.max(min, value)) / step) * step).toFixed(3));

/** Whether a component has a property at all. @param {PartId} part @param {Prop} prop */
export function has(part, prop) {
  if (prop === "shape" || prop === "size" || prop === "corner") return true;
  if (prop === "fill" || prop === "line") return true;
  if (prop === "text") return part !== "block";
  if (prop === "font") return "fontSize" in BASE[part];
  return prop in BASE[part];
}

/** Whether changing a property would show, for what is being edited. @param {Target} target @param {Scope} scope @param {Prop} prop */
export function applies({ part, variant, element }, scope, prop) {
  if (!has(part, prop)) return false;
  // Only Add has an icon to keep a distance from, and only a done task has a tick.
  if (part === "button" && prop === "gap") return scope === "one" ? element === "button.add" : scope === "all" || variant === "button.solid";
  if (part === "check" && prop === "text") return variant === "check.on";
  return true;
}

/** Keeps only valid values this component has. @param {PartId} part @param {unknown} stored @returns {Style} */
export function sanitizeStyle(part, stored) {
  const raw = record(stored);
  /** @type {Style} */
  const style = {};
  for (const prop of NUMBERS) {
    const range = rangeOf(part, prop);
    const value = raw[prop];
    if (range && typeof value === "number" && Number.isFinite(value)) style[prop] = snap(value, range);
  }
  for (const prop of COLOURS) {
    const value = raw[prop];
    if (has(part, prop) && typeof value === "string" && (Object.hasOwn(TOKENS, value) || HEX.test(value))) style[prop] = /** @type {Colour} */ (value);
  }
  const shape = PARTS[part].shapes.find((known) => known === raw.shape);
  if (shape) style.shape = shape;
  if (has(part, "font")) {
    if (typeof raw.font === "string" && Object.hasOwn(FONTS, raw.font)) style.font = /** @type {Style["font"]} */ (raw.font);
    if (raw.weight === 500 || raw.weight === 700) style.weight = raw.weight;
    if (typeof raw.caps === "boolean") style.caps = raw.caps;
  }
  return style;
}

/** @param {unknown} stored @returns {Design} */
export function sanitizeDesign(stored) {
  const raw = record(stored);
  /** @type {Design} */
  const design = { all: {}, variant: {}, one: {} };
  const [all, variant, one] = [record(raw.all), record(raw.variant), record(raw.one)];
  for (const part of PART_IDS) {
    // Their home is the look; a second copy here could disagree with it.
    const style = sanitizeStyle(part, all[part]);
    for (const prop of /** @type {const} */ (["shape", "size", "corner"])) delete style[prop];
    if (filled(style)) design.all[part] = style;
    for (const { id } of VARIANTS[part]) {
      const own = sanitizeStyle(part, variant[id]);
      if (filled(own)) design.variant[id] = own;
    }
  }
  for (const element of ELEMENTS) {
    if (element.variant) continue;
    const own = sanitizeStyle(element.part, one[element.id]);
    if (filled(own)) design.one[element.id] = own;
  }
  return design;
}

/** @param {unknown} stored @returns {Doc} */
export const sanitizeDoc = (stored) => {
  const look = sanitizeLook(record(stored).look);
  return { look, design: sanitizeDesign(record(stored).design), start: look };
};

/** A look chosen whole, with nothing changed on it yet. @param {Look} look @param {Design} [design] @returns {Doc} */
export const startFrom = (look, design = EMPTY_DESIGN) => ({ look, design, start: look });

/**
 * The start of a look stored without one: the preset with its colours, effects
 * and font, whatever its components are now, or else Nightwire's own.
 * @param {Look} look @param {{ look: Look }[]} presets @returns {Look}
 */
export function guessStart(look, presets) {
  const keys = /** @type {("font" | keyof typeof RANGES)[]} */ (["font", ...Object.keys(RANGES)]);
  return presets.find((preset) => keys.every((key) => preset.look[key] === look[key]))?.look ?? DEFAULT_LOOK;
}

/** @param {unknown} stored @returns {SavedLook[]} */
export function sanitizeSaved(stored) {
  /** @type {Map<string, SavedLook>} */
  const saved = new Map();
  for (const item of Array.isArray(stored) ? stored : []) {
    const { name, doc } = record(item);
    const clean = typeof name === "string" ? cleanName(name) : "";
    if (clean && saved.size < MAX_SAVED) saved.set(clean, { name: clean, doc: sanitizeDoc(doc) });
  }
  return [...saved.values()];
}

/** @param {string} name */
export const cleanName = (name) => name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME).trim();

/** Whether two designs look the same, wherever they started. @param {Doc} a @param {Doc} b */
export const sameDoc = (a, b) => JSON.stringify(sanitizeDoc(a)) === JSON.stringify(sanitizeDoc(b));

/** The element being edited. `variant` is the one it is in right now. @typedef {{ part: PartId, variant: string | null, element: string }} Target */

/** Where a property is written: colours set for "all" go to the element's variant. @param {Target} target @param {Scope} scope @param {Prop} prop @returns {Scope} */
export const homeOf = (target, scope, prop) => (scope === "all" && VARIANT_PROPS.has(prop) && VARIANTS[target.part].length > 0 ? "variant" : scope);

/** The values set at one level, the look's shape included. @param {Doc} doc @param {Target} target @param {Scope} scope @returns {Style} */
export function stylesAt({ look, design }, target, scope) {
  if (scope === "one") return design.one[target.element] ?? {};
  if (scope === "variant") return (target.variant && design.variant[target.variant]) || {};
  return { ...design.all[target.part], ...look.parts[target.part] };
}

/** @type {Scope[]} */
const INWARD = ["all", "variant", "one"];

/**
 * What a property is worth when editing at `scope`: the value set there, or
 * the nearest one further out. `inner` names a level further in that sets it
 * too, so a change here won't show on this element.
 * @template {Prop} P
 * @param {Doc} doc @param {Target} target @param {Scope} scope @param {P} prop
 * @returns {{ value: Style[P] | undefined, set: boolean, inner: Scope | null }}
 */
export function read(doc, target, scope, prop) {
  const home = homeOf(target, scope, prop);
  const levels = INWARD.map((level) => stylesAt(doc, target, level)[prop]);
  const at = INWARD.indexOf(home);
  const base = VARIANTS[target.part].find(({ id }) => id === target.variant)?.base[prop];
  const inherited = levels.slice(0, at).findLast((value) => value !== undefined);
  const inner = INWARD.slice(at + 1).findLast((_, index) => levels[at + 1 + index] !== undefined) ?? null;
  const own = levels[at];
  // The look always has a shape, so there "set" means changed from the look it started from.
  const set = home === "all" && isLookProp(prop) ? own !== doc.start.parts[target.part][/** @type {keyof Part} */ (prop)] : own !== undefined;
  return { value: own ?? inherited ?? base ?? BASE[target.part][prop], set, inner };
}

/** @param {Prop} prop */
const isLookProp = (prop) => prop === "shape" || prop === "size" || prop === "corner";

/** Sets a property, or with undefined takes it back to what it inherits. @param {Doc} doc @param {Target} target @param {Scope} scope @param {Style} change @returns {Doc} */
export function write(doc, target, scope, change) {
  let next = doc;
  for (const prop of /** @type {Prop[]} */ (Object.keys(change))) next = writeOne(next, target, homeOf(target, scope, prop), prop, change[prop]);
  return next;
}

/** @param {Doc} doc @param {Target} target @param {Scope} scope @param {Prop} prop @param {Style[Prop]} value @returns {Doc} */
function writeOne(doc, target, scope, prop, value) {
  const { look, design, start } = doc;
  const { part, variant, element } = target;
  if (scope === "all" && isLookProp(prop)) {
    const own = value ?? start.parts[part][/** @type {keyof Part} */ (prop)];
    return { design, start, look: sanitizeLook({ ...look, parts: { ...look.parts, [part]: { ...look.parts[part], [prop]: own } } }) };
  }
  const id = scope === "one" ? element : scope === "variant" ? variant : part;
  if (!id) return doc;
  const level = /** @type {Record<string, Style>} */ (design[scope]);
  // Sanitizing drops the property when it is undefined, and the entry when it is empty.
  const style = { ...level[id], [prop]: value };
  return { look, start, design: sanitizeDesign({ ...design, [scope]: { ...level, [id]: style } }) };
}

/** Takes back everything set at one level. @param {Doc} doc @param {Target} target @param {Scope} scope @returns {Doc} */
export function clearLevel(doc, target, scope) {
  const keys = /** @type {Prop[]} */ (Object.keys(stylesAt(doc, target, scope)));
  return keys.reduce((next, prop) => writeOne(next, target, scope, prop, undefined), doc);
}

/** How many properties are set at one level. @param {Doc} doc @param {Target} target @param {Scope} scope */
export const countAt = (doc, target, scope) =>
  /** @type {Prop[]} */ (Object.keys(stylesAt(doc, target, scope))).filter((prop) => homeOf(target, scope, prop) === scope && read(doc, target, scope, prop).set).length;

/** Moves an element's own values to its component, so every one of its kind has them. @param {Doc} doc @param {Target} target @returns {Doc} */
export function shareOverrides(doc, target) {
  const own = stylesAt(doc, target, "one");
  let next = clearLevel(doc, target, "one");
  // A variant's value would hide the shared one, on this element as well.
  for (const prop of /** @type {Prop[]} */ (Object.keys(own))) {
    if (homeOf(target, "all", prop) === "all") next = writeOne(next, target, "variant", prop, undefined);
  }
  return write(next, target, "all", own);
}

/** @param {object} value */
const filled = (value) => Object.keys(value).length > 0;
/** @param {unknown} value @returns {Record<string, unknown>} */
const record = (value) => /** @type {Record<string, unknown>} */ (typeof value === "object" && value !== null ? value : {});
