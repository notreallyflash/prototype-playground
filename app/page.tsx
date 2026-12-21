import { Gallery } from "@/components/gallery/gallery";
import { SiteHeader } from "@/components/site-header";
import { requireAccess } from "@/lib/access/server";
import { getPrototypes } from "@/lib/prototypes";

export default async function Home() {
  await requireAccess();
  const prototypes = await getPrototypes();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 sm:px-6">
        <Gallery prototypes={prototypes} />
      </main>
    </>
  );
}
