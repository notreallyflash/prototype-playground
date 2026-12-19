import { cn } from "@/lib/utils";

type TagFilterProps = {
  tags: string[];
  selected: string | null;
  onSelect: (tag: string | null) => void;
};

export function TagFilter({ tags, selected, onSelect }: TagFilterProps) {
  return (
    <div role="group" aria-label="Filter by tag" className="flex flex-wrap gap-2">
      {tags.map((tag) => {
        const active = tag === selected;
        return (
          <button
            key={tag}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(active ? null : tag)}
            className={cn(
              "min-h-11 rounded-full border px-4 text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              active
                ? "border-transparent bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground active:bg-muted",
            )}
          >
            {tag}
          </button>
        );
      })}
    </div>
  );
}
