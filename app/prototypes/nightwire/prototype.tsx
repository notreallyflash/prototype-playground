import type { PrototypeProps } from "@/lib/prototype-props";
import { Nightwire } from "./nightwire";
import { Shell } from "./shell";

export default function NightwirePrototype({ header }: PrototypeProps) {
  return (
    // Named, so rows that slide while the page is scrolled pass under the header, not over it.
    <div className="flex min-h-dvh flex-col [&>header]:[view-transition-name:trail-header]">
      {header}
      <Shell>
        <Nightwire />
      </Shell>
    </div>
  );
}
