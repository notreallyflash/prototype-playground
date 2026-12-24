import { CheckIcon, PauseIcon, PlayIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dueLabel, isOverdue } from "./dates.mjs";
import { PriorityMark } from "./priority-mark";
import theme from "./theme.module.css";
import type { Status, Task } from "./types.mjs";

type TaskRowProps = {
  task: Task;
  today: string;
  /** just completed: its title glitches once */
  glitch: boolean;
  /** `control` is the pressed button's id, which finds focus again after the row moves */
  onStatus: (task: Task, status: Status, control: string) => void;
  /** without it the title is plain text */
  onEdit?: (task: Task) => void;
};

export function TaskRow({ task, today, glitch, onStatus, onEdit }: TaskRowProps) {
  const done = task.status === "done";
  const doing = task.status === "doing";
  const late = isOverdue(task, today);
  const checkId = `check-${task.id}`;
  const startId = `start-${task.id}`;
  const textClass = cn("flex min-w-0 flex-1 flex-col justify-center gap-1 px-1 py-1.5 text-left", theme.row);
  const text = (
    <>
      <span
        className={cn(
          "text-base leading-snug wrap-anywhere underline-offset-4 group-hover/title:underline group-active/title:underline",
          done && "text-muted-foreground line-through",
          glitch && theme.glitch,
        )}
      >
        {task.title}
      </span>
      <span className="annotation flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
        {!done && <PriorityMark priority={task.priority} />}
        {task.due && !done && <span className={cn(late && "text-destructive")}>{dueLabel(task.due, today)}</span>}
        {task.project && <span className="wrap-anywhere">#{task.project}</span>}
      </span>
    </>
  );

  return (
    <li className={cn("flex items-center px-1 py-1", theme.cut)} style={{ viewTransitionName: `nightwire-${task.id}` }}>
      <button
        id={checkId}
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`Done: ${task.title}`}
        onClick={() => onStatus(task, done ? "todo" : "done", checkId)}
        className="group grid size-11 shrink-0 place-items-center"
      >
        <span
          className={cn(
            "grid size-5 place-items-center rounded-sm border-2 transition-colors duration-200",
            done
              ? "border-(--edge) bg-primary text-primary-foreground"
              : "border-input group-hover:border-foreground group-active:border-foreground group-active:bg-muted",
          )}
        >
          {done && <CheckIcon aria-hidden className="size-4" strokeWidth={3} />}
        </span>
      </button>
      {onEdit ? (
        <button type="button" aria-haspopup="dialog" onClick={() => onEdit(task)} className={cn("group/title rounded-lg", textClass)}>
          {text}
        </button>
      ) : (
        <div className={textClass}>{text}</div>
      )}
      {!done && (
        <Button
          id={startId}
          variant="ghost"
          size="icon"
          className="size-11 text-muted-foreground"
          aria-label={`${doing ? "Pause" : "Start"}: ${task.title}`}
          onClick={() => onStatus(task, doing ? "todo" : "doing", startId)}
        >
          {doing ? <PauseIcon aria-hidden /> : <PlayIcon aria-hidden />}
        </Button>
      )}
    </li>
  );
}
