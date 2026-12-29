import type { PartId } from "@/components/nightwire/look.mjs";
import { PART_NAMES } from "./elements.mjs";
import { PickButton } from "./pick-button";
import type { Scope, Variant } from "./types";

type ScopePickerProps = {
  part: PartId;
  variant: Variant | null;
  /** whether it is one element, which can differ from the rest */
  single: boolean;
  scope: Scope;
  onScope: (scope: Scope) => void;
};

/** Who a change reaches. The preview outlines the same ones, and the line below says what Nightwire takes on. */
export function ScopePicker({ part, variant, single, scope, onScope }: ScopePickerProps) {
  const options: { id: Scope; label: string }[] = [
    { id: "all", label: `All ${PART_NAMES[part].many.toLowerCase()}` },
    ...(variant ? [{ id: "variant" as const, label: variant.label }] : []),
    ...(single ? [{ id: "one" as const, label: "This one" }] : []),
  ];
  const reach = {
    all: "Shared style. Nightwire takes on its shape, corner and height; the rest stays here.",
    variant: "Shared by this variant, in this workbench.",
    one: "An override on this element only.",
  }[scope];
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Apply changes to" className="grid auto-cols-fr grid-flow-col gap-1.5">
        {options.map(({ id, label }) => (
          <PickButton key={id} selected={scope === id} onClick={() => onScope(id)} className="px-1 text-center leading-tight">{label}</PickButton>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{reach}</p>
    </div>
  );
}
