/* eslint-disable @next/next/no-img-element -- the pictures are small, pre-sized
   WebP files, and the image optimizer is off (next.config.ts). */
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon, ArrowUpRightIcon } from "lucide-react";
import { HeaderBar } from "@/components/site-header";
import { STAGES, type Project } from "./projects";

/** What a picture is, said in full under it: a design must never pass for a working screen. */
const PICTURES = {
  Screenshot: "A screenshot of the working prototype.",
  "Mock-up": "A mock-up: a design for the app, not a working screen.",
} as const;

/**
 * The page at /projects/<slug>: one template for every project, which says
 * what the project is, what stage it is at, what exists and what doesn't. It
 * shows a picture only if one already existed, and otherwise says there is
 * none. Nothing here runs the project.
 */
export function ProjectDetails({ project }: { project: Project }) {
  const { name, description, category, status, preview, link, exists, missing } = project;

  return (
    <div className="flex min-h-dvh flex-col">
      <HeaderBar>
        <nav aria-label="Trail" className="flex min-w-0 items-center">
          <Link
            href="/#more-projects"
            className="flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors hover:bg-muted active:bg-muted"
          >
            <ArrowLeftIcon className="size-4 shrink-0" aria-hidden />
            <span>
              <span className="sr-only">Back to </span>More projects
            </span>
          </Link>
        </nav>
      </HeaderBar>
      <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-20 sm:pt-10">
        <p className="annotation flex flex-wrap gap-x-3 text-muted-foreground">
          <span>Project details</span>
          <span>{category}</span>
        </p>
        <h1 className="mt-2 font-display text-3xl font-[650] text-balance">{name}</h1>
        <p className="mt-3 text-pretty text-muted-foreground">{description}</p>

        <div className="mt-6 rounded-2xl border bg-card p-4 sm:p-5">
          <p className="annotation text-muted-foreground">Stage</p>
          <p className="mt-1 font-display text-xl leading-tight font-[650]">{status}</p>
          <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">{STAGES[status]}</p>
          <p className="mt-3 border-t border-dashed pt-3 text-sm leading-relaxed text-pretty text-muted-foreground">
            This page describes the project. It is separate from Trail and does not run here.
          </p>
        </div>

        <Section title="Interface">
          {preview ? (
            <figure className="overflow-hidden rounded-2xl border bg-muted">
              <img
                src={preview.image.src}
                width={preview.image.width}
                height={preview.image.height}
                alt={preview.alt}
                decoding="async"
                className="mx-auto h-auto max-h-[70dvh] w-auto max-w-full"
              />
              <figcaption className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t bg-card px-4 py-3 text-sm text-muted-foreground">
                <span className="annotation text-foreground">{preview.kind}</span>
                <span>{PICTURES[preview.kind]}</span>
              </figcaption>
            </figure>
          ) : (
            <div className="rounded-2xl border border-dashed p-4 sm:p-5">
              <p className="font-medium">No interface preview yet</p>
              <p className="mt-1 text-sm leading-relaxed text-pretty text-muted-foreground">
                There is no picture of this project&apos;s interface, so none is shown. Nothing here was drawn to stand in for one.
              </p>
            </div>
          )}
        </Section>

        <Section title="Progress">
          <div className="grid gap-4 sm:grid-cols-2">
            <Facts title="What exists" items={exists} />
            <Facts title="Not yet" items={missing} />
          </div>
        </Section>

        <Section title="Resources">
          {link ? (
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground active:decoration-foreground"
            >
              {link.label}
              <ArrowUpRightIcon aria-hidden className="size-4 shrink-0" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : (
            <p className="text-sm leading-relaxed text-muted-foreground">No link is listed for this project.</p>
          )}
        </Section>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 font-display text-xl leading-none font-[650]">{title}</h2>
      {children}
    </section>
  );
}

function Facts({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <h3 className="annotation text-muted-foreground">{title}</h3>
      <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4 text-sm leading-relaxed marker:text-muted-foreground">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
