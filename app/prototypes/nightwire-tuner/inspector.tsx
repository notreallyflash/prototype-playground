import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { PARTS, hasCorner } from "@/components/nightwire/look.mjs";
import { FONT_LABELS } from "./data";
import { applies, clearLevel, countAt, homeOf, rangeOf, read, shareOverrides, write } from "./design.mjs";
import type { Target } from "./design.mjs";
import { ELEMENTS, PART_IDS, PART_NAMES } from "./elements.mjs";
import { ChoiceRow, ColourRow, NumberRow, PropertySection } from "./property-rows";
import { ScopePicker } from "./scope-picker";
import { ShapeGrid } from "./shape-grid";
import type { ColourProp, Doc, ElementInfo, NumberProp, Prop, Scope, Style, Variant } from "./types";
import type { Change } from "./use-design";
import type { Inspected } from "./use-inspected";

type InspectorProps = {
  doc: Doc;
  element: ElementInfo | null;
  target: Target | null;
  variant: Variant | null;
  inspected: Inspected | null;
  scope: Scope;
  onScope: (scope: Scope) => void;
  onSelect: (id: string | null) => void;
  onChange: Change;
};

const FONTS = (Object.keys(FONT_LABELS) as (keyof typeof FONT_LABELS)[]).map((value) => ({ value, label: FONT_LABELS[value] }));

/** The selected element's properties, at the level a change is meant for. */
export function Inspector({ doc, element, target, variant, inspected, scope, onScope, onSelect, onChange }: InspectorProps) {
  const { part } = element ?? {};
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        {element && (
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="min-w-0 truncate font-display text-lg font-[650]">{element.label}</h2>
            {inspected && <span className="annotation shrink-0 text-muted-foreground">{inspected.width} × {inspected.height}</span>}
          </div>
        )}
        {/* From xl: up the list beside the preview does this. */}
        <NativeSelect label="Selected element" value={element?.id ?? ""} onChange={(event) => onSelect(event.target.value || null)} className="xl:hidden">
          <option value="">Nothing selected</option>
          {PART_IDS.map((id) => (
            <optgroup key={id} label={PART_NAMES[id].many}>
              {ELEMENTS.filter((other) => other.part === id).map((other) => <option key={other.id} value={other.id}>{other.label}</option>)}
            </optgroup>
          ))}
        </NativeSelect>
      </div>
      {element && target && part ? (
        <>
          <ScopePicker part={part} variant={variant} single={!element.variant} scope={scope} onScope={onScope} />
          <Levels doc={doc} target={target} scope={scope} name={scope === "one" ? element.label : scope === "variant" ? `${variant?.label} style` : PART_NAMES[part].many} onChange={onChange} />
          <Properties doc={doc} target={target} variant={variant} scope={scope} contrast={inspected?.contrast ?? null} onChange={onChange} />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Press anything in the preview to edit it.</p>
      )}
    </div>
  );
}

/** Taking back, or sharing, everything set at this level. */
function Levels({ doc, target, scope, name, onChange }: { doc: Doc; target: Target; scope: Scope; name: string; onChange: Change }) {
  const count = countAt(doc, target, scope);
  if (count === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" className="h-11 flex-1" onClick={() => onChange(clearLevel(doc, target, scope), `Reset ${name}`)}>
        Reset {count} {count === 1 ? "change" : "changes"}
      </Button>
      {scope === "one" && (
        <Button variant="outline" className="h-11 flex-1" onClick={() => onChange(shareOverrides(doc, target), "Share")}>
          Share with all
        </Button>
      )}
    </div>
  );
}

const NUMBER_LABELS: Record<NumberProp, string> = {
  size: "Height", corner: "Corner", minWidth: "Min width", fontSize: "Size", tracking: "Spacing", padX: "Sides", gap: "Gap", lineWidth: "Width", glow: "Glow", shadow: "Shadow",
};

type PropertiesProps = { doc: Doc; target: Target; variant: Variant | null; scope: Scope; contrast: number | null; onChange: Change };

function Properties({ doc, target, variant, scope, contrast, onChange }: PropertiesProps) {
  const { part } = target;
  const set = (change: Style, label: string) => onChange(write(doc, target, scope, change), label, `${scope}:${target.element}:${Object.keys(change).join()}`);
  const row = <P extends Prop>(prop: P, label: string) => {
    const { value, set: own, inner } = read(doc, target, scope, prop);
    return {
      value,
      label,
      set: own,
      note: inner && (inner === "one" ? "This element has its own value." : `${variant?.label} has its own value.`),
      onClear: () => onChange(write(doc, target, scope, { [prop]: undefined }), `Reset ${label.toLowerCase()}`),
    };
  };
  const number = (prop: NumberProp, name = NUMBER_LABELS[prop]) => {
    const range = applies(target, scope, prop) && rangeOf(part, prop);
    if (!range) return null;
    const { value, ...rest } = row(prop, name);
    return <NumberRow key={prop} {...rest} value={value ?? range.min} range={range} onChange={(next) => set({ [prop]: next }, name)} />;
  };
  const colour = (prop: ColourProp, name: string) =>
    applies(target, scope, prop) && <ColourRow {...row(prop, name)} look={doc.look} onChange={(next) => set({ [prop]: next }, name)} />;
  // Said in the title, because "all" doesn't reach across variants here.
  const whose = scope === "all" && homeOf(target, scope, "fill") === "variant" && variant ? ` · ${variant.label} only` : "";
  const shape = row("shape", "Shape");
  const words = applies(target, scope, "fontSize");

  return (
    <>
      <PropertySection title="Shape and size">
        <ShapeGrid shapes={PARTS[part].shapes} value={shape.value} onChange={(next) => set({ shape: next }, "Shape")} />
        {shape.note && <p className="text-xs text-muted-foreground">{shape.note}</p>}
        {shape.value && hasCorner(shape.value) && number("corner")}
        {number("size")}
        {number("minWidth")}
      </PropertySection>
      {applies(target, scope, "padX") && (
        <PropertySection title="Padding">
          {number("padX")}
          {number("gap")}
        </PropertySection>
      )}
      {words && (
        <PropertySection title={part === "row" ? "Title text" : "Text"}>
          <ChoiceRow {...withDefault(row("font", "Typeface"), doc.look.font)} options={FONTS} onChange={(font) => set({ font }, "Typeface")} />
          <ChoiceRow {...row("weight", "Weight")} options={[{ value: 500 as const, label: "Medium" }, { value: 700 as const, label: "Bold" }]} onChange={(weight) => set({ weight }, "Weight")} />
          <ChoiceRow {...row("caps", "Case")} options={[{ value: false, label: "As typed" }, { value: true, label: "Capitals" }]} onChange={(caps) => set({ caps }, "Case")} />
          {number("fontSize")}
          {number("tracking")}
        </PropertySection>
      )}
      <PropertySection title={`Colour${whose}`}>
        {colour("fill", "Fill")}
        {colour("text", part === "check" ? "Tick" : "Text")}
        {contrast !== null && (
          <p className="text-sm text-muted-foreground">
            Contrast <span className="annotation text-foreground">{contrast.toFixed(1)}:1</span>
            {contrast < 4.5 && part !== "check" && ". Under 4.5:1 is hard to read."}
          </p>
        )}
      </PropertySection>
      <PropertySection title={`Border${whose}`}>
        {colour("line", "Line")}
        {number("lineWidth")}
      </PropertySection>
      <PropertySection title="Effects">
        {number("glow")}
        {number("shadow")}
      </PropertySection>
    </>
  );
}

/** A typeface that isn't set is the look's. */
const withDefault = <T, R extends { value: T | undefined }>(row: R, value: T) => ({ ...row, value: row.value ?? value });
