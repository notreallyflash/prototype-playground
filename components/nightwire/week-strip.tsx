import { cn } from "@/lib/utils";
import { dayOfMonth, isOverdue, longDay, shortWeekday } from "./dates.mjs";
import { part } from "./part";
import theme from "./theme.module.css";
import type { DayLoad, Priority } from "./types.mjs";

const MAX_BLOCKS = 5;
const BLOCK: Record<Priority, string> = {
  high: "[--fill:var(--primary)] [--line:var(--edge)] [--forced-fill:CanvasText]",
  medium: "[--fill:var(--ion)] [--line:var(--ion)] [--forced-fill:GrayText]",
  low: "[--fill:var(--background)] [--line:var(--muted-foreground)]",
};

type WeekStripProps = { week: DayLoad[]; today: string; selected: string | null; onSelect: (day: string | null) => void };

/** The next seven days as stacks, one block per open task. Pressing a day filters the list. */
export function WeekStrip({ week, today, selected, onSelect }: WeekStripProps) {
  return (
    <div role="group" aria-label="Next seven days" className="grid grid-cols-7">
      {week.map(({ day, tasks }) => {
        const late = tasks.filter((task) => isOverdue(task, today)).length;
        const count = `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}${late ? `, ${late} overdue` : ""}`;
        return (
          <button
            key={day}
            type="button"
            aria-pressed={selected === day}
            aria-label={`${longDay(day)}, ${count}`}
            onClick={() => onSelect(selected === day ? null : day)}
            className={cn(
              theme.day,
              "flex min-w-0 flex-col items-stretch rounded-lg gap-1 px-1 pt-1.5 pb-1 sm:gap-2 sm:pt-3 sm:pb-2 transition-colors duration-200 sm:px-2",
              selected === day
                ? "bg-card shadow-[inset_0_0_0_2px_var(--signal)]"
                : "hover:bg-card active:bg-card",
            )}
          >
            <span aria-hidden className={cn(theme.stack, "flex flex-col justify-end gap-0.5 border-b border-input pb-1 sm:gap-1")}>
              {tasks.slice(0, MAX_BLOCKS).reverse().map((task) => (
                <span
                  key={task.id}
                  {...part(
                    "block",
                    isOverdue(task, today) ? "[--fill:var(--destructive)] [--line:var(--destructive)] [--forced-fill:Highlight]" : BLOCK[task.priority],
                    !isOverdue(task, today) && task.priority === "high" && theme.lit,
                  )}
                />
              ))}
            </span>
            <span aria-hidden className="flex flex-col items-center leading-tight">
              <span className={cn("text-sm", day === today ? "font-bold" : "text-muted-foreground")}>
                {day === today ? "Today" : shortWeekday(day)}
              </span>
              <span className="annotation text-muted-foreground">{dayOfMonth(day)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
