import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import meta from "./metadata.json";
import Prototype from "./prototype";

export const metadata: Metadata = {
  title: meta.title,
  description: meta.description,
};

export default function MotionTunerPage() {
  return <Prototype header={<SiteHeader title={meta.title} />} />;
}
