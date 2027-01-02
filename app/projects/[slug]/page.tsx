import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectDetails } from "@/components/gallery/more-projects/project-details";
import { findProject } from "@/components/gallery/more-projects/projects";
import { requireAccess } from "@/lib/access/server";

// A page about one of the projects under "More projects" (C-36). It describes
// the project; nothing runs here. Signed in only, like the gallery it comes
// from. The slug is looked up in the hand-written list and never used
// otherwise, so an unknown one is a 404.
export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  await requireAccess();
  const project = findProject((await params).slug);
  return project ? { title: `${project.name}, project details`, description: project.description } : {};
}

export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  await requireAccess();
  const project = findProject((await params).slug);
  if (!project) notFound();
  return <ProjectDetails project={project} />;
}
