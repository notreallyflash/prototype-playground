import { cn } from "@/lib/utils";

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
          className={cn(
            "min-h-11 min-w-11 max-w-full truncate rounded-lg border px-3 text-sm transition-colors duration-200",
            selected === project
              ? "border-signal shadow-[inset_0_0_0_1px_var(--signal)]"
              : "text-muted-foreground hover:bg-card hover:text-foreground active:bg-card active:text-foreground",
          )}
        >
          {project === null ? "All" : `#${project}`}
        </button>
      ))}
    </div>
  );
}
