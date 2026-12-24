import { part } from "./part";

type ProjectFilterProps = { projects: string[]; selected: string | null; onSelect: (project: string | null) => void };

export function ProjectFilter({ projects, selected, onSelect }: ProjectFilterProps) {
  if (projects.length === 0) return null;
  return (
    <div role="group" aria-label="Project" className="flex flex-wrap gap-2">
      {[null, ...projects].map((project) => (
        <button
          key={project ?? ""}
          type="button"
          aria-pressed={selected === project}
          onClick={() => onSelect(project)}
          {...part(
            "chip",
            "min-w-11 max-w-full truncate text-sm transition-colors duration-200 [--fill:var(--surface)]",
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
