import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocPage } from "@/components/prototype-doc/doc-page";
import { requireAccess } from "@/lib/access/server";
import { getPrototypeDoc } from "@/lib/prototypes";

// A prototype's HOW_IT_WORKS.md, readable in the app. Signed in only, for
// public prototypes too: the document describes the code. An unknown slug is
// a 404, and signed out the proxy and requireAccess send every address here
// to the sign-in page alike, so nothing shows which slugs exist.
export async function generateMetadata({ params }: PageProps<"/how-it-works/[slug]">): Promise<Metadata> {
  await requireAccess();
  const doc = await getPrototypeDoc((await params).slug);
  return doc ? { title: `How ${doc.prototype.title} works`, description: doc.prototype.description } : {};
}

export default async function HowItWorksPage({ params }: PageProps<"/how-it-works/[slug]">) {
  await requireAccess();
  const doc = await getPrototypeDoc((await params).slug);
  if (!doc) notFound();
  return <DocPage prototype={doc.prototype} source={doc.source} />;
}
