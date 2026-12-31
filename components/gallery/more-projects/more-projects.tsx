import { ProjectCard } from "./project-card";
import { PROJECTS } from "./projects";

/** Below the gallery, and quieter than it: smaller type, smaller pictures, and nothing that looks like it opens a prototype: each card opens a page about the project. */
export function MoreProjects() {
  const pictured = PROJECTS.filter((p) => p.preview);
  const rest = PROJECTS.filter((p) => !p.preview);

  return (
    <section aria-labelledby="more-projects" className="mt-16 flex flex-col gap-4 border-t border-dashed pt-10 sm:mt-20">
      <div className="flex flex-col gap-x-4 gap-y-1.5 sm:flex-row sm:items-baseline">
        <h2 id="more-projects" className="shrink-0 font-display text-xl leading-none font-[650]">
          More projects
        </h2>
        <p className="text-sm text-pretty text-muted-foreground">Separate from Trail, at different stages. They don&apos;t run here; each has a page that describes it.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {pictured.map((project) => (
          <ProjectCard key={project.name} project={project} />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {rest.map((project) => (
          <ProjectCard key={project.name} project={project} />
        ))}
      </div>
    </section>
  );
}
