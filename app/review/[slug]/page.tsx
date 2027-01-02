import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewPage } from "@/components/review/review-page";
import { hasPlan } from "@/components/review/plans";
import { requireAccess } from "@/lib/access/server";
import { getPrototype } from "@/lib/prototypes";

// Review Mode for one prototype (C-38). Signed in only. The slug is looked up
// among the discovered prototypes and then among the hand-written plans, so an
// unknown one, or a project under More projects, is a 404. It imports no
// prototype: only the plan, which is text.
async function find(slug: string) {
  const prototype = await getPrototype(slug);
  return prototype && hasPlan(prototype.slug) ? prototype : null;
}

export async function generateMetadata({ params }: PageProps<"/review/[slug]">): Promise<Metadata> {
  await requireAccess();
  const prototype = await find((await params).slug);
  return prototype ? { title: `Review ${prototype.title}`, description: `A guided review of ${prototype.title}.` } : {};
}

export default async function Page({ params }: PageProps<"/review/[slug]">) {
  await requireAccess();
  const prototype = await find((await params).slug);
  if (!prototype) notFound();
  return <ReviewPage prototype={prototype} />;
}
