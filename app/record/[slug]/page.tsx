import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StagePanel } from "@/components/lifecycle/stage-panel";
import { DocPage } from "@/components/prototype-doc/doc-page";
import { requireAccess } from "@/lib/access/server";
import { getPrototypeRecord } from "@/lib/prototypes";

// A prototype's RECORD.md, readable in the app: why it exists, where it
// stands, what was decided and what comes next. Signed in only, for public
// prototypes too. An unknown slug is a 404, and signed out the proxy and
// requireAccess send every address here to the sign-in page alike. The route
// is shared and dynamic, like /how-it-works/[slug], and safe for the same
// reason: it reads Markdown and imports no prototype (D-17). Projects under
// More projects have no record here: their page is /projects/<slug>.
export async function generateMetadata({ params }: PageProps<"/record/[slug]">): Promise<Metadata> {
  await requireAccess();
  const record = await getPrototypeRecord((await params).slug);
  return record ? { title: `${record.prototype.title}: record`, description: record.prototype.description } : {};
}

export default async function RecordPage({ params }: PageProps<"/record/[slug]">) {
  await requireAccess();
  const record = await getPrototypeRecord((await params).slug);
  if (!record) notFound();
  return <DocPage kind="record" prototype={record.prototype} source={record.source} lead={<StagePanel stage={record.prototype.stage} />} />;
}
