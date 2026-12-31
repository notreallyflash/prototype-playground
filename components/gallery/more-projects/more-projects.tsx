import { cn } from "@/lib/utils";
import { SectionHeading } from "../section-heading";
import { ProjectCard } from "./project-card";
import { PROJECTS } from "./projects";

/**
 * Below the prototypes, and marked as a different kind of thing: these are
 * described here, they don't run here. Each card has a cover and opens a page
 * about the project; what a project really has to show is on that page.
 */
export function MoreProjects() {
  return (
    <section aria-labelledby="more-projects" className="mt-16 flex flex-col gap-5 sm:mt-24">
      <SectionHeading
        id="more-projects"
        title="More projects"
        description="Separate from Trail, each at its real stage. They don't run here; each has a page that says what exists and what doesn't."
        runs={false}
        kind="Described here"
      />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-6 lg:gap-6">
        {PROJECTS.map((project, index) => (
          <div key={project.slug} className={cn("md:col-span-3", index >= 2 && "lg:col-span-2")}>
            <ProjectCard project={project} />
          </div>
        ))}
      </div>
    </section>
  );
}
