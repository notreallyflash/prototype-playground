import type { PrototypeProps } from "@/lib/prototype-props";
import { MotionTuner } from "./motion-tuner";

export default function MotionTunerPrototype({ header }: PrototypeProps) {
  return (
    <div className="flex h-dvh flex-col">
      {header}
      <main className={header ? "flex min-h-0 flex-1 flex-col border-t" : "flex min-h-0 flex-1 flex-col"}>
        <MotionTuner />
      </main>
    </div>
  );
}
