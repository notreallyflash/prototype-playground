import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { requireAccess } from "@/lib/access/server";
import meta from "./metadata.json";
import Prototype from "./prototype";

// Both check access themselves: the title and description are private too.
export async function generateMetadata(): Promise<Metadata> {
  await requireAccess();
  return { title: meta.title, description: meta.description };
}

export default async function MotionTunerPage() {
  await requireAccess();
  return <Prototype header={<SiteHeader title={meta.title} />} />;
}
