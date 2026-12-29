// @ts-check
// Turns a design into CSS over Nightwire's kit. Three levels, each stronger
// than the one before: component, variant, element. :where() keeps the
// selectors themselves out of it; the repeated prefix is the only weight.
import { FONTS, toVars } from "../../../components/nightwire/look.mjs";
import { TOKENS } from "./design.mjs";
import { ELEMENTS, PART_IDS, TEXT_IN, VARIANTS, partSelector } from "./elements.mjs";
/** @import { Look, PartId } from "../../../components/nightwire/look.mjs" */
/** @import { Colour, Design, Doc, Scope, Style, TokenId } from "./types" */

export const STAGE = "[data-workbench]";

/** @param {Colour} colour */
export const colourCss = (colour) => (Object.hasOwn(TOKENS, colour) ? TOKENS[/** @type {TokenId} */ (colour)].css : colour);

const EFFECTS = "drop-shadow(0 0 var(--wb-glow) var(--primary)) drop-shadow(0 calc(var(--wb-shadow) / 2) var(--wb-shadow) rgb(0 0 0 / 0.5))";

/** @type {(selector: string, declarations: string[]) => string[]} */
const rule = (selector, declarations) => (declarations.length ? [`${selector} {\n${declarations.map((line) => `  ${line};`).join("\n")}\n}`] : []);

/** The kit's own shape properties, for one element instead of all. @param {Look} look @param {PartId} part @param {Style} style */
function shapeVars(look, part, { shape, corner, size }) {
  if (shape === undefined && corner === undefined && size === undefined) return [];
  const own = look.parts[part];
  const vars = toVars({ ...look, parts: { ...look.parts, [part]: { shape: shape ?? own.shape, corner: corner ?? own.corner, size: size ?? own.size } } });
  return Object.entries(vars)
    .filter(([name]) => name.startsWith(`--nw-${part}-`) || (part === "check" && name.startsWith("--nw-tick")))
    .map(([name, value]) => `${name}: ${value}`);
}

/**
 * @param {string} prefix with this level's weight
 * @param {string} selector
 * @param {PartId} part
 * @param {Style} style the values set at this level
 * @param {Look} look
 */
function styleRules(prefix, selector, part, style, look) {
  const box = shapeVars(look, part, style);
  if (style.fill) box.push(`--fill: ${colourCss(style.fill)}`);
  if (style.line) box.push(`--line: ${colourCss(style.line)}`);
  if (style.lineWidth !== undefined) box.push(`--line-width: ${style.lineWidth}px`);
  if (style.minWidth !== undefined) box.push(`min-width: ${style.minWidth}px`);
  if (style.gap !== undefined) box.push(`gap: ${style.gap}px`);
  // One filter draws both, from properties, so each level can set either alone.
  if (style.glow !== undefined) box.push(`--wb-glow: ${style.glow}px`);
  if (style.shadow !== undefined) box.push(`--wb-shadow: ${style.shadow}px`);
  if (style.glow !== undefined || style.shadow !== undefined) box.push(`filter: ${EFFECTS}`);
  if (style.text) box.push(`color: ${colourCss(style.text)}`);

  const padding = style.padX === undefined ? [] : [`padding-left: calc(${style.padX}px + var(--nw-${part}-left))`, `padding-right: calc(${style.padX}px + var(--nw-${part}-right))`];
  const words = [];
  if (style.text && TEXT_IN[part]) words.push(`color: ${colourCss(style.text)}`);
  if (style.font) words.push(`font-family: ${FONTS[style.font]}, ui-sans-serif, system-ui, sans-serif`);
  if (style.fontSize !== undefined) words.push(`font-size: ${style.fontSize}px`);
  if (style.weight) words.push(`font-weight: ${style.weight}`);
  if (style.tracking !== undefined) words.push(`letter-spacing: ${style.tracking}px`);
  if (style.caps !== undefined) words.push(`text-transform: ${style.caps ? "uppercase" : "none"}`);

  const inner = TEXT_IN[part];
  const at = (/** @type {string} */ end) => `${prefix} :where(${selector}${end})`;
  // A text field's padding is on its input, a row's is on the row.
  if (part === "field") words.push(...padding);
  else box.push(...padding);
  const pressable = style.fill && (part === "button" || part === "chip" || part === "option");
  const pressed = pressable ? [`--fill: color-mix(in srgb, ${colourCss(/** @type {Colour} */ (style.fill))} 85%, var(--foreground))`] : [];
  return [
    ...rule(at(""), inner ? box : [...box, ...words]),
    ...(inner ? rule(at(inner), words) : []),
    ...(pressable ? [`@media (hover: hover) {\n${rule(at(":not(:disabled):hover"), pressed)[0]}\n}`, ...rule(at(":not(:disabled):active"), pressed)] : []),
  ];
}

/**
 * The design as a style sheet. Elements are samples that exist only in the
 * workbench, so an export leaves them out.
 * @param {Doc} doc
 * @param {{ prefix?: string, elements?: boolean }} [options]
 */
export function toCss({ look, design }, { prefix = STAGE, elements = true } = {}) {
  const weigh = (/** @type {Scope} */ scope) => prefix.repeat({ all: 2, variant: 3, one: 4 }[scope]);
  const rules = [];
  for (const part of PART_IDS) {
    rules.push(...styleRules(weigh("all"), partSelector(part), part, design.all[part] ?? {}, look));
  }
  for (const part of PART_IDS) {
    for (const { id, selector } of VARIANTS[part]) {
      const style = design.variant[id] ?? {};
      rules.push(...styleRules(weigh("variant"), selector, part, style, look));
    }
  }
  if (elements) for (const { id, part, selector } of ELEMENTS) rules.push(...elementRules(weigh("one"), { id, part, selector }, look, design));
  // Not inherited: a row's glow is not its checkbox's.
  if (rules.some((css) => css.includes("--wb-"))) rules.unshift(...rule(`${prefix} :where([data-part])`, ["--wb-glow: 0px", "--wb-shadow: 0px"]));
  return rules.join("\n");
}

/** An element can change variant (a filter gets selected), so its shape is restated for each. @param {string} prefix @param {{ id: string, part: PartId, selector: string }} element @param {Look} look @param {Design} design */
function elementRules(prefix, { id, part, selector }, look, design) {
  const style = design.one[id];
  if (!style) return [];
  const rules = styleRules(prefix, selector, part, style, look);
  for (const variant of VARIANTS[part]) {
    const { shape, corner, size } = design.variant[variant.id] ?? {};
    const inherits = (shape && !style.shape) || (corner !== undefined && style.corner === undefined) || (size !== undefined && style.size === undefined);
    const own = style.shape !== undefined || style.corner !== undefined || style.size !== undefined;
    if (!own || !inherits) continue;
    const merged = { shape: style.shape ?? shape, corner: style.corner ?? corner, size: style.size ?? size };
    rules.push(...rule(`${prefix} :where(${selector}):is(${variant.selector})`, shapeVars(look, part, merged)));
  }
  return rules;
}

/** Outlines what a change will reach: the element itself solid, the others that share the change dashed. @param {string} element @param {string | null} shared selector */
export function markCss(element, shared) {
  const free = ":not(:focus-visible, label:has(:focus-visible))";
  const own = `${STAGE}[data-mode="select"] :where(${element})${free} { outline: 2px solid var(--tool); outline-offset: 2px; }`;
  return shared ? `${STAGE}[data-mode="select"] :where(${shared})${free} { outline: 1px dashed var(--tool); outline-offset: 2px; }\n${own}` : own;
}
