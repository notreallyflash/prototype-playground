import type { PrototypeProps } from "@/lib/prototype-props";
import { Nightwire } from "./nightwire";
import { Shell } from "./shell";

export default function NightwirePrototype({ header }: PrototypeProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      <Shell>
        <Nightwire />
      </Shell>
    </div>
  );
}
