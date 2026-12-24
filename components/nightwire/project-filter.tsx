import { part } from "./part";

type ProjectFilterProps = { projects: string[]; selected: string | null; onSelect: (project: string | null) => void };

/** One row that scrolls sideways on a phone, however many projects; wraps from sm: up. */
export function ProjectFilter({ projects, selected, onSelect }: ProjectFilterProps) {
  if (projects.length === 0) return null;
  return (
    <div role="group" aria-label="Project" className="-mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:my-0 sm:flex-wrap sm:overflow-visible sm:p-0">
      {[null, ...projects].map((project) => (
        <button
          key={project ?? ""}
          type="button"
          aria-pressed={selected === project}
          onClick={() => onSelect(project)}
          {...part(
            "chip",
            "max-w-full min-w-11 shrink-0 truncate text-sm transition-colors duration-200 [--fill:var(--surface)]",
            selected === project
              ? "[--line-width:2px] [--line:var(--signal)]"
              : "text-muted-foreground [--line:var(--border)] hover:text-foreground hover:[--fill:var(--card)] active:text-foreground active:[--fill:var(--card)]",
          )}
        >
          {project === null ? "All" : `#${project}`}
        </button>
      ))}
    </div>
  );
}
