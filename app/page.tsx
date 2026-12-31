import { Gallery } from "@/components/gallery/gallery";
import { Intro } from "@/components/gallery/intro";
import { MoreProjects } from "@/components/gallery/more-projects/more-projects";
import { PROJECTS } from "@/components/gallery/more-projects/projects";
import { SiteHeader } from "@/components/site-header";
import { requireAccess } from "@/lib/access/server";
import { getPrototypes } from "@/lib/prototypes";

/**
 * The request's time, for relative dates ("2 days ago"). A server component
 * renders once per request, so this is stable for that render, and passing it
 * down keeps the client's hydration identical to the server's HTML.
 */
function requestTime() {
  return Date.now();
}

export default async function Home() {
  await requireAccess();
  const prototypes = await getPrototypes();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 sm:px-6 sm:pb-24">
        <Intro prototypes={prototypes.filter((p) => !p.hidden).length} projects={PROJECTS.length} />
        <Gallery prototypes={prototypes} now={requestTime()} />
        <MoreProjects />
      </main>
    </>
  );
}
