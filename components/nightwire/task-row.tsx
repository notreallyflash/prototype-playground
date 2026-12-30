import type { PointerEvent, ReactNode } from "react";
import { CheckIcon, PauseIcon, PlayIcon, TextIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dueLabel, isOverdue } from "./dates.mjs";
import { part } from "./part";
import { PriorityMark } from "./priority-mark";
import theme from "./theme.module.css";
import { Tip } from "./tip";
import type { Status, Task } from "./types.mjs";

type TaskRowProps = {
  task: Task;
  today: string;
  /** just completed: its title glitches once */
  glitch: boolean;
  /** just added: its outline lights up once */
  fresh?: boolean;
  /** off where the heading above already says the day */
  showDue?: boolean;
  /** pressed somewhere on the row, perhaps to drag it */
  onGrab?: (task: Task, event: PointerEvent) => void;
  /** `control` is the pressed button's id, which finds focus again after the row moves */
  onStatus: (task: Task, status: Status, control: string) => void;
  /** without it the title is plain text */
  onEdit?: (task: Task) => void;
  /** the title as shown, when some of it is marked */
  title?: ReactNode;
  /** a line of the notes */
  excerpt?: ReactNode;
  /** one more button, before Start */
  action?: ReactNode;
};

export function TaskRow({ task, today, glitch, fresh = false, showDue = true, onGrab, onStatus, onEdit, title, excerpt, action }: TaskRowProps) {
  const done = task.status === "done";
  const doing = task.status === "doing";
  const late = isOverdue(task, today);
  const checkId = `check-${task.id}`;
  const startId = `start-${task.id}`;
  const textClass = "flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-1 self-stretch px-1 py-1.5 text-left";
  const text = (
    <>
      <span
        className={cn(
          // However wide the row, a long title keeps to a line that reads well.
          "max-w-prose text-base leading-snug wrap-anywhere underline-offset-4 group-hover/title:underline group-active/title:underline",
          done && "text-muted-foreground line-through",
          glitch && theme.glitch,
        )}
      >
        <span>{title ?? task.title}</span>
        {task.notes && (
          <span className="ml-2 inline-flex align-[-0.15em] text-muted-foreground">
            <TextIcon aria-hidden className="size-3.5" />
            <span className="sr-only">Has notes</span>
          </span>
        )}
      </span>
      {excerpt && <span className="max-w-prose text-sm leading-snug wrap-anywhere text-muted-foreground">{excerpt}</span>}
      <span className="annotation flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-3 text-muted-foreground">
        {!done && <PriorityMark priority={task.priority} />}
        {doing && <span className="text-foreground">In progress</span>}
        {showDue && task.due && !done && <span className={cn(late && "text-destructive")}>{dueLabel(task.due, today)}</span>}
        {task.project && <span className="wrap-anywhere">#{task.project}</span>}
      </span>
    </>
  );

  return (
    <li
      {...part("row", "flex items-center py-1 [--fill:var(--card)] [--line:var(--card)]", onEdit && "hover:[--line:var(--input)] active:[--line:var(--input)]", fresh && theme.fresh)}
      onPointerDown={onGrab && ((event) => onGrab(task, event))}
      style={{ viewTransitionName: `nightwire-${task.id}` }}
    >
      <Tip label={done ? "Mark as not done" : "Mark as done"}>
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
            {...part(
              "check",
              "grid place-items-center",
              done
                ? "text-primary-foreground [--fill:var(--primary)] [--line:var(--edge)] [--forced-fill:CanvasText]"
                : "[--fill:var(--card)] [--line:var(--input)] group-hover:[--line:var(--foreground)] group-active:[--fill:var(--muted)] group-active:[--line:var(--foreground)]",
            )}
          >
            {done && <CheckIcon aria-hidden strokeWidth={3} />}
          </span>
        </button>
      </Tip>
      {onEdit ? (
        <button id={`edit-${task.id}`} type="button" aria-haspopup="dialog" onClick={() => onEdit(task)} className={cn("group/title rounded-lg", textClass)}>
          {text}
        </button>
      ) : (
        <div className={textClass}>{text}</div>
      )}
      {action}
      {!done && (
        <Tip label={doing ? "Pause: no longer in progress" : "Start: mark as in progress"}>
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
        </Tip>
      )}
    </li>
  );
}
