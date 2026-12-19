import { Gallery } from "@/components/gallery/gallery";
import { SiteHeader } from "@/components/site-header";
import { getPrototypes } from "@/lib/prototypes";

export default function Home() {
  const prototypes = getPrototypes();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 sm:px-6">
        <Gallery prototypes={prototypes} />
      </main>
    </>
  );
}
