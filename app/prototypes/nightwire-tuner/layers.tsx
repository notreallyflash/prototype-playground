import { cn } from "@/lib/utils";
import { ELEMENTS, PART_IDS, PART_NAMES } from "./elements.mjs";
import type { Design, ElementInfo, Scope } from "./types";

type LayersProps = { design: Design; selected: ElementInfo | null; onSelect: (id: string, scope?: Scope) => void };

/** Every element by component, for finding one without aiming. Narrower screens have the same list as a menu in the panel. */
export function Layers({ design, selected, onSelect }: LayersProps) {
  return (
    <nav aria-label="Elements" data-thumbnail-hide className="hidden w-52 shrink-0 overflow-y-auto border-r p-2 xl:block">
      <ul>
        {PART_IDS.map((part) => {
          const open = selected?.part === part;
          const elements = ELEMENTS.filter((element) => element.part === part);
          return (
            <li key={part}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => onSelect(elements[0].id, "all")}
                className={cn("flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm hover:bg-muted active:bg-muted", open && "font-semibold")}
              >
                {PART_NAMES[part].many}
              </button>
              <div inert={!open} className={cn("grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                <ul className="min-h-0 overflow-hidden">
                  {elements.map(({ id, label }) => (
                    <li key={id} className="p-0.5 pl-3">
                      <button
                        type="button"
                        aria-current={selected?.id === id || undefined}
                        onClick={() => onSelect(id)}
                        className={cn(
                          "flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm text-muted-foreground hover:bg-muted active:bg-muted",
                          selected?.id === id && "text-foreground shadow-[inset_0_0_0_2px_var(--signal)]",
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{label}</span>
                        {design.one[id] && <span className="annotation">own</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
