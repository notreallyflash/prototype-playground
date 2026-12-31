/* eslint-disable @next/next/no-img-element -- the pictures are small, pre-sized
   WebP files, and the image optimizer is off (next.config.ts). */
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon, ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import { Cover } from "@/components/covers/cover";
import { HeaderBar } from "@/components/site-header";
import { cn } from "@/lib/utils";
import { KindMark } from "../section-heading";
import { PROJECTS, SOURCE, STAGES, STAGE_STRIP, type Extra, type Project } from "./projects";

/** What a picture is, said in full beside it: a design must never pass for a working screen. */
const PICTURES = {
  Screenshot: "A screenshot of the working prototype.",
  "Mock-up": "A mock-up: a design for the app, not a working screen.",
} as const;

const BACK = "flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors hover:bg-muted active:bg-muted";
const PANEL = "rounded-2xl border bg-card p-5 sm:p-6";

/**
 * The page at /projects/<slug>: one template and one order for every project
 * (C-36), laid out as a case study (C-37). Its cover and what it is; its stage
 * among the five; what exists and what isn't built, side by side and drawn
 * alike; its real picture if one already existed, labelled; more from its own
 * documents; where the facts come from; and the way back. The cover is
 * artwork. Only the labelled picture is evidence. Nothing here runs the project.
 */
export function ProjectDetails({ project }: { project: Project }) {
  const { slug, name, description, about, category, status, preview, link, exists, missing, extras = [] } = project;
  const at = STAGE_STRIP.indexOf(status as (typeof STAGE_STRIP)[number]);
  const next = PROJECTS[(PROJECTS.indexOf(project) + 1) % PROJECTS.length];

  return (
    <div className="flex min-h-dvh flex-col">
      <HeaderBar>
        <nav aria-label="Trail" className="flex min-w-0 items-center">
          <Link href="/#more-projects" className={BACK}>
            <ArrowLeftIcon className="size-4 shrink-0" aria-hidden />
            <span>
              <span className="sr-only">Back to </span>More projects
            </span>
          </Link>
        </nav>
      </HeaderBar>
      <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-20 sm:px-6 sm:pt-12">
        <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12">
          <div className="flex min-w-0 flex-col gap-4">
            <p className="annotation flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
              <KindMark runs={false}>Project details</KindMark>
              <span>{category}</span>
            </p>
            <h1 className="font-display text-[clamp(2.5rem,7vw,4.25rem)] leading-[1.02] font-[650] text-balance">{name}</h1>
            <p className="text-lg leading-relaxed text-pretty">{description}</p>
            <p className="leading-relaxed text-pretty text-muted-foreground">{about}</p>
          </div>
          <div className="aspect-[16/10] overflow-hidden rounded-2xl border">
            <Cover id={slug} />
          </div>
        </div>

        <Section title="Stage">
          <div className={PANEL}>
            <ol className="grid gap-2 sm:grid-cols-5">
              {STAGE_STRIP.map((stage, i) => {
                const current = i === at;
                return (
                  <li
                    key={stage}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "flex items-baseline gap-3 rounded-xl border px-3.5 py-2.5 text-sm leading-tight sm:min-h-20 sm:flex-col sm:justify-between sm:gap-2 sm:py-3",
                      current ? "border-foreground bg-foreground font-medium text-background" : i < at ? "border-foreground/40 text-foreground" : "border-dashed text-muted-foreground",
                    )}
                  >
                    <span className="annotation">{String(i + 1).padStart(2, "0")}</span>
                    <span>
                      {stage}
                      {current && <span className="sr-only"> (this project&apos;s stage)</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 leading-relaxed text-pretty">
              <span className="font-medium">{status}.</span> <span className="text-muted-foreground">{STAGES[status]}</span>
            </p>
            <p className="mt-3 border-t border-dashed pt-3 text-sm leading-relaxed text-pretty text-muted-foreground">
              This page describes the project. It is separate from Trail and does not run here.
            </p>
          </div>
        </Section>

        <Section title="Progress">
          <div className="grid gap-4 md:grid-cols-2 lg:gap-6">
            <Facts title="What exists today" items={exists} done />
            <Facts title="Not built yet" items={missing} />
          </div>
        </Section>

        <Section title="Interface">
          {preview ? (
            <figure className="grid overflow-hidden rounded-2xl border bg-card md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div className="flex items-center justify-center bg-muted p-5 sm:p-8">
                <img
                  src={preview.image.src}
                  width={preview.image.width}
                  height={preview.image.height}
                  alt={preview.alt}
                  decoding="async"
                  className="h-auto max-h-[32rem] w-auto max-w-full rounded-lg border"
                />
              </div>
              <figcaption className="flex flex-col justify-center gap-3 border-t p-5 sm:p-8 md:border-t-0 md:border-l">
                <span className="annotation self-start rounded-md border border-foreground px-2 py-1 text-foreground">{preview.kind}</span>
                <span className="text-lg leading-snug font-medium text-pretty">{PICTURES[preview.kind]}</span>
                {preview.note && <span className="leading-relaxed text-pretty text-muted-foreground">{preview.note}</span>}
                <span className="text-sm leading-relaxed text-pretty text-muted-foreground">
                  The drawing at the top of this page is the project&apos;s cover: artwork, not a picture of it.
                </span>
              </figcaption>
            </figure>
          ) : (
            <p className={cn(PANEL, "border-dashed bg-transparent leading-relaxed text-pretty text-muted-foreground")}>
              No interface preview is available yet. There is no picture of this project&apos;s interface to show, and none was drawn to stand in for one. The drawing at the top of this
              page is its cover: artwork, not a picture of it.
            </p>
          )}
        </Section>

        {extras.map((extra) => (
          <Section key={extra.title} title={extra.title}>
            <ExtraBlock extra={extra} />
          </Section>
        ))}

        <Section title="Resources">
          {link ? (
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg font-medium underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground active:decoration-foreground"
            >
              {link.label}
              <ArrowUpRightIcon aria-hidden className="size-4 shrink-0" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : (
            <p className="leading-relaxed text-muted-foreground">No link is listed for this project.</p>
          )}
          <p className="annotation mt-4 border-t border-dashed pt-4 text-muted-foreground">{SOURCE}</p>
        </Section>

        <nav aria-label="More projects" className="mt-12 flex flex-col gap-3 border-t pt-6 sm:flex-row sm:items-stretch sm:justify-between">
          <Link href="/#more-projects" className={cn(BACK, "border bg-card px-4")}>
            <ArrowLeftIcon className="size-4 shrink-0" aria-hidden />
            Back to the gallery
          </Link>
          {next !== project && (
            <Link href={`/projects/${next.slug}`} className={cn(BACK, "group justify-between border bg-card px-4 sm:justify-end")}>
              <span>
                <span className="text-muted-foreground">Next project: </span>
                {next.name}
              </span>
              <ArrowRightIcon className="size-4 shrink-0 transition-transform duration-200 ease-out-quart group-hover:translate-x-1 group-active:translate-x-1 motion-reduce:transition-none" aria-hidden />
            </Link>
          )}
        </nav>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12 sm:mt-16">
      <h2 className="mb-4 font-display text-2xl leading-none font-[650]">{title}</h2>
      {children}
    </section>
  );
}

const LIST = "flex flex-col gap-2 leading-relaxed";

/**
 * Both lists are the same size and weight: what isn't built matters as much
 * as what is. Only the mark differs, filled for what exists and hollow for
 * what doesn't, as on the gallery's headings.
 */
function Facts({ title, items, done = false }: { title: string; items: string[]; done?: boolean }) {
  return (
    <div className={PANEL}>
      <h3 className="flex items-center gap-2.5 font-display text-xl leading-tight font-[650]">
        <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full border-[1.5px] border-foreground", done && "bg-foreground")} />
        {title}
      </h3>
      <ul className={cn(LIST, "mt-4")}>
        {items.map((item) => (
          <li key={item} className="flex gap-3 border-t border-dashed pt-2 text-pretty first:border-t-0 first:pt-0">
            <span aria-hidden className={cn("mt-[0.6em] size-1.5 shrink-0 rounded-full border border-foreground", done && "bg-foreground")} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ExtraBlock({ extra }: { extra: Extra }) {
  return (
    <div className={PANEL}>
      {extra.intro && <p className="mb-4 leading-relaxed text-pretty text-muted-foreground">{extra.intro}</p>}
      {"steps" in extra && (
        <ol className={LIST}>
          {extra.steps.map((step, i) => (
            <li key={step} className="flex gap-4 border-t border-dashed pt-2 text-pretty first:border-t-0 first:pt-0">
              <span aria-hidden className="annotation mt-1 shrink-0 text-muted-foreground">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      )}
      {"items" in extra && (
        <ul className={cn(LIST, extra.items.length > 1 && "list-disc pl-4 marker:text-muted-foreground")}>
          {extra.items.map((item) => (
            <li key={item} className="text-pretty">
              {item}
            </li>
          ))}
        </ul>
      )}
      {"rows" in extra && (
        <dl className="flex flex-col leading-relaxed">
          <div className="annotation hidden gap-4 pb-2 text-muted-foreground sm:grid sm:grid-cols-[2fr_3fr]" aria-hidden>
            <span>{extra.columns[0]}</span>
            <span>{extra.columns[1]}</span>
          </div>
          {extra.rows.map(([term, detail]) => (
            <div key={term} className="grid gap-x-4 gap-y-0.5 border-t border-dashed py-2.5 first:border-t-0 sm:grid-cols-[2fr_3fr] sm:first:border-t">
              <dt className="font-medium">{term}</dt>
              <dd className="text-muted-foreground">{detail}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
