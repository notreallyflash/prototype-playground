import type { ReactNode } from "react";
import { longDay } from "@/components/nightwire/dates.mjs";
import { KitButton } from "@/components/nightwire/kit-button";
import type { Filter } from "@/components/nightwire/types.mjs";
import { Button } from "@/components/ui/button";

type DayHeadingProps = { day: string; open: number; done: number; onShowAll: () => void };

/** Says which day the list is showing, and how to leave it. */
export function DayHeading({ day, open, done, onShowAll }: DayHeadingProps) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 border-b" style={{ viewTransitionName: "nightwire-day" }}>
      <p className="font-bold sm:text-lg">
        {longDay(day)}{" "}
        <span className="annotation inline-block sm:ml-1 font-normal whitespace-nowrap text-muted-foreground">
          {open > 0 || done === 0 ? `${open} open` : `all ${done} done`}
        </span>
      </p>
      <Button variant="ghost" className="-mr-2 h-11 shrink-0 px-3" onClick={onShowAll}>Show all days</Button>
    </div>
  );
}

type EmptyProps = {
  /** no tasks at all, not only none shown */
  none: boolean;
  query: string;
  filter: Filter;
  onExample: () => void;
  onAdd: () => void;
  onShowAll: () => void;
};

/** Why the list is empty, and the next thing to do. */
export function EmptyList({ none, query, filter, onExample, onAdd, onShowAll }: EmptyProps) {
  const within = filter.project ? ` in #${filter.project}` : "";
  if (none) {
    return (
      <Empty title="A clear board" text="Type your first task above. End with a day to put it on the week, and add !high or #project if you like.">
        <KitButton tone="outline" onClick={onExample}>Fill in an example</KitButton>
      </Empty>
    );
  }
  if (query) {
    return <Empty title={`Nothing matches “${query}”`} text={`${within || filter.day ? `Searched${within}${filter.day ? ` on ${longDay(filter.day)}` : ""}. ` : ""}Titles, notes and projects are searched.`} />;
  }
  return (
    <Empty title={filter.day ? `Nothing due ${longDay(filter.day)}${within}` : `Nothing${within}`} text={filter.day ? "A free day, or room for something that’s late." : ""}>
      <KitButton onClick={onAdd}>Add a task</KitButton>
      <KitButton tone="outline" onClick={onShowAll}>Show all tasks</KitButton>
    </Empty>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 py-6">
      <div className="flex max-w-md flex-col gap-1">
        <p className="text-xl font-bold wrap-anywhere">{title}</p>
        {text && <p className="text-pretty text-muted-foreground">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

/** Everything shown is done. */
export function AllDone({ day, project }: Filter) {
  return (
    <div className="flex flex-col gap-1 py-2">
      <p className="text-xl font-bold">All clear</p>
      <p className="text-muted-foreground">{`Everything${project ? ` in #${project}` : ""}${day ? ` due ${longDay(day)}` : ""} is done.`}</p>
    </div>
  );
}
