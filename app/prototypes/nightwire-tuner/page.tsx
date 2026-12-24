import type { Metadata } from "next";
import { PrototypeHeader } from "@/components/prototype-header";
import { requireAccess } from "@/lib/access/server";
import meta from "./metadata.json";
import Prototype from "./prototype";

// Both check access themselves: the title and description are private too.
export async function generateMetadata(): Promise<Metadata> {
  await requireAccess();
  return { title: meta.title, description: meta.description };
}

export default async function NightwireTunerPage() {
  await requireAccess();
  return <Prototype header={<PrototypeHeader slug="nightwire-tuner" />} />;
}
