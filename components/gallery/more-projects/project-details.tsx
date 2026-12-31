/* eslint-disable @next/next/no-img-element -- the pictures are small, pre-sized
   WebP files, and the image optimizer is off (next.config.ts). */
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon, ArrowUpRightIcon } from "lucide-react";
import { HeaderBar } from "@/components/site-header";
import { cn } from "@/lib/utils";
import { SOURCE, STAGES, STAGE_STRIP, type Extra, type Project } from "./projects";

/** What a picture is, said in full under it: a design must never pass for a working screen. */
const PICTURES = {
  Screenshot: "A screenshot of the working prototype.",
  "Mock-up": "A mock-up: a design for the app, not a working screen.",
} as const;

/**
 * The page at /projects/<slug>: one template and one order for every project.
 * What it is, its stage among the five, its picture if one already existed,
 * what exists and what isn't built, more from its own documents, and where to
 * read on. A project without a picture gets a sentence, not an empty frame.
 * Nothing here runs the project.
 */
export function ProjectDetails({ project }: { project: Project }) {
  const { name, description, about, category, status, preview, link, exists, missing, extras = [] } = project;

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
        <p className="mt-3 text-pretty">{description}</p>
        <p className="mt-2 text-pretty text-muted-foreground">{about}</p>

        <Section title="Stage">
          <div className="rounded-2xl border bg-card p-4 sm:p-5">
            <ol className="grid gap-1.5 sm:grid-cols-5">
              {STAGE_STRIP.map((stage, i) => {
                const current = stage === status;
                return (
                  <li
                    key={stage}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "flex items-baseline gap-2 rounded-lg border px-3 py-2 text-sm leading-tight sm:flex-col sm:gap-1 sm:px-2.5",
                      current ? "border-foreground bg-foreground font-medium text-background" : "border-dashed text-muted-foreground",
                    )}
                  >
                    <span className="annotation">{i + 1}</span>
                    <span>
                      {stage}
                      {current && <span className="sr-only"> (this project&apos;s stage)</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-3 text-sm leading-relaxed text-pretty">
              <span className="font-medium">{status}.</span> <span className="text-muted-foreground">{STAGES[status]}</span>
            </p>
            <p className="mt-3 border-t border-dashed pt-3 text-sm leading-relaxed text-pretty text-muted-foreground">
              This page describes the project. It is separate from Trail and does not run here.
            </p>
          </div>
        </Section>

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
              <figcaption className="flex flex-col gap-1 border-t bg-card px-4 py-3 text-sm text-muted-foreground">
                <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="annotation text-foreground">{preview.kind}</span>
                  <span>{PICTURES[preview.kind]}</span>
                </span>
                {preview.note && <span>{preview.note}</span>}
              </figcaption>
            </figure>
          ) : (
            <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
              No interface preview is available yet. There is no picture of this project&apos;s interface to show, and none was drawn to stand in for one.
            </p>
          )}
        </Section>

        <Section title="Progress">
          <div className="grid gap-4 sm:grid-cols-2">
            <Facts title="What exists today" items={exists} />
            <Facts title="Not built yet" items={missing} />
          </div>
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
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground active:decoration-foreground"
            >
              {link.label}
              <ArrowUpRightIcon aria-hidden className="size-4 shrink-0" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : (
            <p className="text-sm leading-relaxed text-muted-foreground">No link is listed for this project.</p>
          )}
          <p className="annotation mt-4 border-t border-dashed pt-4 text-muted-foreground">{SOURCE}</p>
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

const LIST = "flex flex-col gap-1.5 pl-4 text-sm leading-relaxed marker:text-muted-foreground";

/** Both lists look the same: what isn't built matters as much as what is. */
function Facts({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <h3 className="font-medium">{title}</h3>
      <ul className={cn(LIST, "mt-2 list-disc")}>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function ExtraBlock({ extra }: { extra: Extra }) {
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      {extra.intro && <p className="mb-3 text-sm leading-relaxed text-pretty text-muted-foreground">{extra.intro}</p>}
      {"steps" in extra && (
        <ol className={cn(LIST, "list-decimal")}>
          {extra.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {"items" in extra && (
        <ul className={cn(LIST, extra.items.length > 1 ? "list-disc" : "pl-0")}>
          {extra.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {"rows" in extra && (
        <dl className="flex flex-col text-sm leading-relaxed">
          <div className="annotation hidden gap-4 pb-2 text-muted-foreground sm:grid sm:grid-cols-[2fr_3fr]" aria-hidden>
            <span>{extra.columns[0]}</span>
            <span>{extra.columns[1]}</span>
          </div>
          {extra.rows.map(([term, detail]) => (
            <div key={term} className="grid gap-x-4 gap-y-0.5 border-t border-dashed py-2 first:border-t-0 sm:grid-cols-[2fr_3fr] sm:first:border-t">
              <dt className="font-medium">{term}</dt>
              <dd className="text-muted-foreground">{detail}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
