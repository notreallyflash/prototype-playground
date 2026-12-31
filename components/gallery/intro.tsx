import { ArrowDownIcon } from "lucide-react";
import { KindMark } from "./section-heading";

const JUMP =
  "group flex min-h-11 items-center gap-3 rounded-xl border bg-card px-4 transition-colors duration-200 ease-out-quart hover:border-foreground hover:bg-muted active:border-foreground active:bg-muted";
const ARROW =
  "ml-auto size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out-quart group-hover:translate-y-0.5 group-active:translate-y-0.5 motion-reduce:transition-none sm:ml-1";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * What Trail is, and the two kinds of thing in it, before any card: the
 * prototypes that run here and the projects that are only described (C-37).
 * Each line leads to its part of the page.
 */
export function Intro({ prototypes, projects }: { prototypes: number; projects: number }) {
  return (
    <div className="flex flex-col gap-4 pt-5 pb-6 sm:pt-8 sm:pb-8">
      <h1 className="max-w-4xl font-display text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.04] font-[650] text-balance">
        Try ideas before they’re built for real.
      </h1>
      <p className="max-w-2xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
        Trail holds ideas made real enough to judge. Open a prototype and use it, or read where a project really stands.
      </p>
      <nav aria-label="On this page" className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {prototypes > 0 && (
          <a href="#prototypes" className={JUMP}>
            <KindMark runs>Runs here</KindMark>
            <span className="text-sm font-medium">{count(prototypes, "prototype", "prototypes")}</span>
            <ArrowDownIcon aria-hidden className={ARROW} />
          </a>
        )}
        <a href="#more-projects" className={JUMP}>
          <KindMark runs={false}>Described here</KindMark>
          <span className="text-sm font-medium">{count(projects, "more project", "more projects")}</span>
          <ArrowDownIcon aria-hidden className={ARROW} />
        </a>
      </nav>
    </div>
  );
}
