/* eslint-disable @next/next/no-img-element -- the pictures are small, pre-sized
   WebP files, and the image optimizer is off (next.config.ts). */
import Link from "next/link";
import { ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import type { Project } from "./projects";

/** Not a link itself: "View project details" opens the page that describes the project (C-36), and a public address, if there is one, leaves Trail. */
export function ProjectCard({ project }: { project: Project }) {
  const { slug, name, description, category, status, preview, link } = project;

  return (
    <article className="flex overflow-hidden rounded-2xl border bg-card">
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 sm:p-5">
        <p className="annotation text-muted-foreground">{category}</p>
        <h3 className="font-display text-xl leading-tight font-[650]">{name}</h3>
        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">{description}</p>
        <div className="mt-auto flex flex-col items-start pt-1">
          <Link
            href={`/projects/${slug}`}
            className="flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground active:decoration-foreground"
          >
            <span>
              View project details<span className="sr-only">: {name}</span>
            </span>
            <ArrowRightIcon aria-hidden className="size-4 shrink-0" />
          </Link>
          {link && (
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground active:decoration-foreground"
            >
              {link.label}
              <ArrowUpRightIcon aria-hidden className="size-4 shrink-0" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
          <p className="annotation text-foreground">
            <span className="sr-only">Status: </span>
            {status}
          </p>
        </div>
      </div>
      {preview && (
        <figure className="relative w-2/5 max-w-52 shrink-0 overflow-hidden border-l bg-muted">
          <img
            src={preview.image.src}
            width={preview.image.width}
            height={preview.image.height}
            alt={preview.alt}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover object-top"
          />
          <figcaption className="annotation absolute right-2 bottom-2 rounded-md border bg-card px-1.5 py-0.5 text-muted-foreground">{preview.kind}</figcaption>
        </figure>
      )}
    </article>
  );
}
