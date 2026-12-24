import type { PrototypeProps } from "@/lib/prototype-props";
import { NightwireTuner } from "./nightwire-tuner";

export default function NightwireTunerPrototype({ header }: PrototypeProps) {
  return (
    <div className="flex h-dvh flex-col">
      {header}
      <main className={header ? "flex min-h-0 flex-1 flex-col border-t" : "flex min-h-0 flex-1 flex-col"}>
        <h1 className="sr-only">Nightwire Tuner</h1>
        <NightwireTuner linked={Boolean(header)} />
      </main>
    </div>
  );
}
