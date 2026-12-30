import { CalendarIcon } from "lucide-react";
import type { KeyboardEvent, PointerEvent } from "react";
import { TaskRow } from "@/components/nightwire/task-row";
import type { Status, Task } from "@/components/nightwire/types.mjs";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Marked } from "./marked";
import { RescheduleMenu } from "./reschedule-menu";
import { notesExcerpt } from "./search.mjs";
import { splitByDay } from "./tasks.mjs";
import type { Group, When } from "./tasks.mjs";

type Section = Exclude<Group, "doing"> | When;
const LABELS: Record<Section, string> = { overdue: "Overdue", today: "Today", upcoming: "Coming up", undated: "No date", todo: "To do", done: "Done" };

type TaskListProps = {
  groups: Record<Group, Task[]>;
  today: string;
  /** splits open tasks into today, later and undated; off when only a later day is shown */
  byDay: boolean;
  /** shown under Today when nothing is due then */
  freeToday?: string;
  glitchId: string | null;
  /** the task just added */
  freshId: string | null;
  onGrab: (task: Task, event: PointerEvent) => void;
  /** the words searched for */
  terms: readonly string[];
  onStatus: (task: Task, status: Status, control: string) => void;
  /** `field` is the one to start in */
  onEdit: (task: Task, field?: "due") => void;
  onReschedule: (tasks: Task[], day: string | null) => void;
  onClearDone: (tasks: Task[]) => void;
};

/** Up and Down go to the same control of the next task, across sections. Tab still visits everything. */
export function moveBetweenTasks(event: KeyboardEvent<HTMLElement>) {
  const kind = /^(check|edit|start)-/.exec(document.activeElement?.id ?? "")?.[0];
  if (!kind || (event.key !== "ArrowDown" && event.key !== "ArrowUp") || event.altKey || event.ctrlKey || event.metaKey) return;
  const controls = [...event.currentTarget.querySelectorAll<HTMLElement>(`[id^="${kind}"]`)];
  const next = controls[controls.findIndex((control) => control === document.activeElement) + (event.key === "ArrowDown" ? 1 : -1)];
  event.preventDefault();
  next?.focus();
}

export function TaskList({ groups, today, byDay, freeToday, glitchId, freshId, onGrab, terms, onStatus, onEdit, onReschedule, onClearDone }: TaskListProps) {
  const { overdue, doing, todo, done } = groups;
  // Filed by when they are due, so each count agrees with the week. Started ones lead their section, and their rows say so.
  const open = [...doing, ...todo];
  const sections: [Section, Task[]][] = [
    ["overdue", overdue],
    ...(byDay ? (Object.entries(splitByDay(open, today)) as [When, Task[]][]) : [["todo", open] satisfies [Section, Task[]]]),
    ["done", done],
  ];
  return sections.filter(([group, tasks]) => tasks.length > 0 || (group === "today" && freeToday)).map(([group, tasks]) => (
    <section key={group} aria-labelledby={`nightwire-${group}`} className="flex flex-col gap-1">
      <div
        className={cn("flex items-center gap-3", group === "overdue" || group === "done" ? "min-h-11" : "min-h-8 sm:min-h-11")}
        style={{ viewTransitionName: `nightwire-heading-${group}` }}
      >
        <h2 id={`nightwire-${group}`} className={cn("text-lg font-bold", group === "overdue" && "text-destructive")}>
          {LABELS[group]}{" "}
          {tasks.length > 0 && <span className="annotation ml-1 font-normal text-muted-foreground">{tasks.length}</span>}
        </h2>
        {group === "overdue" && overdue.length > 1 && (
          <RescheduleMenu
            today={today}
            trigger={<Button variant="ghost" className="ml-auto h-11 px-3" />}
            onPick={(day) => onReschedule(overdue, day)}
          >
            Reschedule all
          </RescheduleMenu>
        )}
        {group === "done" && (
          <Button variant="ghost" className="ml-auto h-11 px-3 text-muted-foreground" onClick={() => onClearDone(done)}>
            Clear<span className="sr-only"> done tasks</span>
          </Button>
        )}
      </div>
      {tasks.length === 0 && <p className="text-pretty text-muted-foreground">{freeToday}</p>}
      <ul className="flex flex-col gap-1.5">
        {tasks.map((task) => {
          const excerpt = terms.length > 0 ? notesExcerpt(task, terms) : null;
          return (
            <TaskRow
              key={task.id}
              task={task}
              today={today}
              glitch={glitchId === task.id}
              fresh={freshId === task.id}
              showDue={group !== "today"}
              onGrab={onGrab}
              onStatus={onStatus}
              onEdit={onEdit}
              title={terms.length > 0 ? <Marked text={task.title} terms={terms} /> : undefined}
              excerpt={excerpt && <Marked text={excerpt} terms={terms} />}
              action={
                group !== "done" && (
                  <RescheduleMenu
                    today={today}
                    due={task.due}
                    tip="Move to another day"
                    trigger={<Button variant="ghost" size="icon" className={cn("size-11", group !== "overdue" && "text-muted-foreground")} aria-label={`Move to another day: ${task.title}`} />}
                    onPick={(day) => onReschedule([task], day)}
                    onOther={() => onEdit(task, "due")}
                  >
                    <CalendarIcon aria-hidden />
                  </RescheduleMenu>
                )
              }
            />
          );
        })}
      </ul>
    </section>
  ));
}
