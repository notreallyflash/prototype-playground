"use client";

import { useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { dayOfMonth, isOverdue, longDay, shortWeekday } from "./dates.mjs";
import { part } from "./part";
import theme from "./theme.module.css";
import { Tip } from "./tip";
import type { DayLoad, Priority, Task } from "./types.mjs";

const MAX_BLOCKS = 5;
const TIP_TASKS = 6;
const LATE = "[--fill:var(--destructive)] [--line:var(--destructive)] [--forced-fill:Highlight]";
const BLOCK: Record<Priority, string> = {
  high: "[--fill:var(--primary)] [--line:var(--edge)] [--forced-fill:CanvasText]",
  medium: "[--fill:var(--ion)] [--line:var(--ion)] [--forced-fill:GrayText]",
  low: "[--fill:var(--background)] [--line:var(--muted-foreground)]",
};

type WeekStripProps = {
  week: DayLoad[];
  today: string;
  selected: string | null;
  onSelect: (day: string | null) => void;
  /** the day a dragged task is over */
  dropDay?: string | null;
};

/**
 * The next seven days as stacks, one block per open task. Pressing a day
 * filters the list; pointing at it lists its tasks. One Tab stop: arrow keys
 * move along the days.
 */
export function WeekStrip({ week, today, selected, onSelect, dropDay = null }: WeekStripProps) {
  const [reached, setReached] = useState<string | null>(null);
  const stop = week.find(({ day }) => day === (reached ?? selected))?.day ?? week[0]?.day;

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const days = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-day]")];
    const at = days.findIndex((day) => day === document.activeElement);
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: days.length - 1 }[event.key];
    if (to === undefined || at < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    days[to]?.focus();
  };

  return (
    <div role="group" aria-label="Next seven days" className="grid grid-cols-7" onKeyDown={move}>
      {week.map(({ day, tasks }) => {
        const late = tasks.filter((task) => isOverdue(task, today)).length;
        const count = `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}${late ? `, ${late} overdue` : ""}`;
        // With more than fit, a number takes the top block's place.
        const blocks = tasks.length > MAX_BLOCKS ? MAX_BLOCKS - 1 : tasks.length;
        return (
          <Tip key={day} side="bottom" label={<DayTasks day={day} tasks={tasks} />}>
            <button
              type="button"
              data-day={day}
              tabIndex={day === stop ? 0 : -1}
              aria-pressed={selected === day}
              aria-label={`${longDay(day)}, ${count}`}
              onFocus={() => setReached(day)}
              onClick={() => onSelect(selected === day ? null : day)}
              className={cn(
                theme.day,
                "flex min-w-0 flex-col items-stretch rounded-lg gap-1 px-1 pt-1.5 pb-1 sm:gap-2 sm:pt-3 sm:pb-2 transition-colors duration-200 sm:px-2 lg:px-1",
                dropDay === day
                  ? "bg-muted shadow-[inset_0_0_0_2px_var(--signal)]"
                  : selected === day
                    ? "bg-card shadow-[inset_0_0_0_2px_var(--signal)]"
                    : "hover:bg-card active:bg-card",
              )}
            >
              <span aria-hidden className={cn(theme.stack, "flex flex-col justify-end gap-0.5 border-b border-input pb-1 sm:gap-1")}>
                {tasks.length > MAX_BLOCKS && <span className="annotation text-center leading-none">+{tasks.length - blocks}</span>}
                {tasks.slice(0, blocks).reverse().map((task) => (
                  <span
                    key={task.id}
                    {...part("block", isOverdue(task, today) ? LATE : BLOCK[task.priority], !isOverdue(task, today) && task.priority === "high" && theme.lit)}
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
          </Tip>
        );
      })}
    </div>
  );
}

function DayTasks({ day, tasks }: { day: string; tasks: Task[] }) {
  return (
    <>
      <p className="font-bold">{longDay(day)}</p>
      {tasks.length === 0 && <p className="text-muted-foreground">Nothing due</p>}
      {tasks.slice(0, TIP_TASKS).map((task) => <p key={task.id} className="truncate">{task.title}</p>)}
      {tasks.length > TIP_TASKS && <p className="text-muted-foreground">and {tasks.length - TIP_TASKS} more</p>}
    </>
  );
}

const KEY: [string, string][] = [["Overdue", LATE], ["High", BLOCK.high], ["Medium", BLOCK.medium], ["Low", BLOCK.low]];

/** What the blocks' colours mean. */
export function WeekKey({ className }: { className?: string }) {
  return (
    <ul aria-label="Block colours" className={cn("flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground", className)}>
      {KEY.map(([label, colours]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span aria-hidden {...part("block", "w-4", theme.swatch, colours)} />
          {label}
        </li>
      ))}
    </ul>
  );
}
