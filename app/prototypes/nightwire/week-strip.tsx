import { cn } from "@/lib/utils";
import { dayOfMonth, longDay, shortWeekday } from "./dates.mjs";
import { isOverdue } from "./tasks.mjs";
import theme from "./theme.module.css";
import type { DayLoad, Priority } from "./types.mjs";

const MAX_BLOCKS = 5;
const BLOCK: Record<Priority, string> = {
  high: "border-(--edge) bg-primary",
  medium: "border-(--ion) bg-(--ion)",
  low: "border-muted-foreground bg-transparent",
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
              "flex min-w-0 flex-col items-stretch gap-2 px-1 pt-3 pb-2 transition-colors duration-200 sm:px-2",
              selected === day
                ? "bg-card shadow-[inset_0_0_0_2px_var(--signal)]"
                : "hover:bg-card active:bg-card",
            )}
          >
            <span aria-hidden className="flex h-24 flex-col justify-end gap-1 border-b border-input pb-1">
              {tasks.slice(0, MAX_BLOCKS).reverse().map((task) => (
                <span
                  key={task.id}
                  className={cn(
                    "h-3.5 border",
                    isOverdue(task, today) ? "border-destructive bg-destructive" : BLOCK[task.priority],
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
