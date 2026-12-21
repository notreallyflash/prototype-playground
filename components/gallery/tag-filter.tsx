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
              "annotation min-h-11 rounded-full border px-4 text-[0.8rem] transition-[border-color,color,box-shadow] duration-200 ease-out-quart",
              // Selected: a signal border twice as thick and full-strength
              // text, so it doesn't rely on colour alone.
              active
                ? "border-signal text-foreground shadow-[inset_0_0_0_1px_var(--signal)]"
                : "border-border text-muted-foreground hover:border-[color-mix(in_oklch,var(--signal)_60%,var(--border))] hover:text-foreground active:border-[color-mix(in_oklch,var(--signal)_60%,var(--border))] active:text-foreground",
            )}
          >
            <span aria-hidden="true">#</span>
            {tag}
          </button>
        );
      })}
    </div>
  );
}
