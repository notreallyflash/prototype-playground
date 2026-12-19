import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import meta from "./metadata.json";
import { MotionTuner } from "./motion-tuner";

export const metadata: Metadata = {
  title: meta.title,
  description: meta.description,
};

export default function MotionTunerPage() {
  return (
    <div className="flex h-dvh flex-col">
      <SiteHeader title={meta.title} />
      <main className="flex min-h-0 flex-1 flex-col border-t">
        <MotionTuner />
      </main>
    </div>
  );
}
