import { CalendarIcon } from "lucide-react";
import { STATUS_LABELS } from "@/components/nightwire/labels";
import { TaskRow } from "@/components/nightwire/task-row";
import type { Status, Task } from "@/components/nightwire/types.mjs";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Marked } from "./marked";
import { RescheduleMenu } from "./reschedule-menu";
import { notesExcerpt } from "./search.mjs";
import type { Group } from "./tasks.mjs";

const ORDER: Group[] = ["overdue", "doing", "todo", "done"];
const LABELS: Record<Group, string> = { overdue: "Overdue", ...STATUS_LABELS };

type TaskListProps = {
  groups: Record<Group, Task[]>;
  today: string;
  glitchId: string | null;
  /** the words searched for */
  terms: readonly string[];
  onStatus: (task: Task, status: Status, control: string) => void;
  /** `field` is the one to start in */
  onEdit: (task: Task, field?: "due") => void;
  onReschedule: (tasks: Task[], day: string | null) => void;
  onClearDone: (tasks: Task[]) => void;
};

export function TaskList({ groups, today, glitchId, terms, onStatus, onEdit, onReschedule, onClearDone }: TaskListProps) {
  return ORDER.filter((group) => groups[group].length > 0).map((group) => (
    <section key={group} aria-labelledby={`nightwire-${group}`} className="flex flex-col gap-1">
      <div
        className={cn("flex items-center gap-3", group === "overdue" || group === "done" ? "min-h-11" : "min-h-8 sm:min-h-11")}
        style={{ viewTransitionName: `nightwire-heading-${group}` }}
      >
        <h2 id={`nightwire-${group}`} className={cn("text-lg font-bold", group === "overdue" && "text-destructive")}>
          {LABELS[group]} <span className="annotation ml-1 font-normal text-muted-foreground">{groups[group].length}</span>
        </h2>
        {group === "overdue" && groups.overdue.length > 1 && (
          <RescheduleMenu
            today={today}
            trigger={<Button variant="ghost" className="ml-auto h-11 px-3" />}
            onPick={(day) => onReschedule(groups.overdue, day)}
          >
            Reschedule all
          </RescheduleMenu>
        )}
        {group === "done" && (
          <Button variant="ghost" className="ml-auto h-11 px-3 text-muted-foreground" onClick={() => onClearDone(groups.done)}>
            Clear<span className="sr-only"> done tasks</span>
          </Button>
        )}
      </div>
      <ul className="flex flex-col gap-1.5">
        {groups[group].map((task) => {
          const excerpt = terms.length > 0 ? notesExcerpt(task, terms) : null;
          return (
            <TaskRow
              key={task.id}
              task={task}
              today={today}
              glitch={glitchId === task.id}
              onStatus={onStatus}
              onEdit={onEdit}
              title={terms.length > 0 ? <Marked text={task.title} terms={terms} /> : undefined}
              excerpt={excerpt && <Marked text={excerpt} terms={terms} />}
              action={
                group === "overdue" && (
                  <RescheduleMenu
                    today={today}
                    trigger={<Button variant="ghost" size="icon" className="size-11" aria-label={`Reschedule: ${task.title}`} />}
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
