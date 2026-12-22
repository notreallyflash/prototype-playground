import type { PrototypeProps } from "@/lib/prototype-props";
import { MotionTuner } from "./motion-tuner";

export default function MotionTunerPrototype({ header }: PrototypeProps) {
  return (
    <div className="flex h-dvh flex-col">
      {header}
      <main className={header ? "flex min-h-0 flex-1 flex-col border-t" : "flex min-h-0 flex-1 flex-col"}>
        {/* The page's one heading, for screen readers; the header (or, on
            the public page, nothing) shows the title visually. */}
        <h1 className="sr-only">Motion Tuner</h1>
        <MotionTuner />
      </main>
    </div>
  );
}
