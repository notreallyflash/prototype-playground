import { Button } from "@/components/ui/button";
import { STATUS_LABELS } from "@/components/nightwire/labels";
import { TaskRow } from "@/components/nightwire/task-row";
import type { Status, Task } from "@/components/nightwire/types.mjs";

const ORDER: Status[] = ["doing", "todo", "done"];

type TaskListProps = {
  groups: Record<Status, Task[]>;
  today: string;
  glitchId: string | null;
  onStatus: (task: Task, status: Status, control: string) => void;
  onEdit: (task: Task) => void;
  onClearDone: (tasks: Task[]) => void;
};

export function TaskList({ groups, today, glitchId, onStatus, onEdit, onClearDone }: TaskListProps) {
  return ORDER.filter((status) => groups[status].length > 0).map((status) => (
    <section key={status} aria-labelledby={`nightwire-${status}`} className="flex flex-col gap-1">
      <div className="flex min-h-11 items-center gap-3" style={{ viewTransitionName: `nightwire-heading-${status}` }}>
        <h2 id={`nightwire-${status}`} className="text-lg font-bold">
          {STATUS_LABELS[status]} <span className="annotation ml-1 font-normal text-muted-foreground">{groups[status].length}</span>
        </h2>
        {status === "done" && (
          <Button variant="ghost" className="ml-auto h-11 px-3 text-muted-foreground" onClick={() => onClearDone(groups.done)}>
            Clear<span className="sr-only"> done tasks</span>
          </Button>
        )}
      </div>
      <ul className="flex flex-col gap-1.5">
        {groups[status].map((task) => (
          <TaskRow key={task.id} task={task} today={today} glitch={glitchId === task.id} onStatus={onStatus} onEdit={onEdit} />
        ))}
      </ul>
    </section>
  ));
}
