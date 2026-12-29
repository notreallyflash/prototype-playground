import { CalendarIcon, CheckIcon, PlayIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./example.module.css";

/**
 * Stand-ins for things people know from real apps, made here for the preview:
 * they share no code, style or data with Stockroom, Nightwire or a booking
 * system. Each is the inside of one button. `data-on` (pointed at, focused or
 * played) and `data-done` (pressed) on the copy around it move the parts.
 */
export type Example = {
  id: string;
  tab: string;
  /** What the button does, for its accessible name. */
  action: string;
  Card: (props: { done: boolean }) => ReactNode;
};

const FACE =
  "relative block h-26 overflow-hidden rounded-xl border bg-card text-left transition-[border-color] duration-200 ease-out-quart group-data-on/copy:border-muted-foreground motion-reduce:transition-none [@container_stage_(height>=44rem)]:h-32";
const OFF_RIGHT = "translate-x-full group-data-on/copy:translate-x-0";

function RoomCard({ done }: { done: boolean }) {
  return (
    <span className={FACE}>
      <span className="flex items-start justify-between gap-2 px-3.5 pt-3">
        <span className="flex flex-col gap-0.5">
          <span className="font-display text-lg leading-tight font-[650]">Cedar room</span>
          <span className="annotation text-muted-foreground">8 seats, floor 2</span>
        </span>
        <span className="annotation pt-1">{done ? "Yours" : "Free now"}</span>
      </span>
      <span className="annotation absolute inset-x-3.5 bottom-3 text-muted-foreground">Next meeting 14:00</span>
      <span
        className={cn(
          styles.moves, OFF_RIGHT,
          "absolute inset-x-0 bottom-0 flex h-11 items-center gap-2 px-3.5 text-sm font-medium",
          done ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
        )}
      >
        {done ? <CheckIcon aria-hidden className="size-4" /> : <CalendarIcon aria-hidden className="size-4" />}
        {done ? "Booked 10:00 to 10:30" : "Book 10:00 to 10:30"}
      </span>
    </span>
  );
}

function StockRow({ done }: { done: boolean }) {
  return (
    <span className={FACE}>
      <span className="flex flex-col gap-0.5 px-3.5 pt-3">
        <span className="truncate font-medium">Blue centrefeed roll</span>
        <span className="annotation text-muted-foreground">CLN-ROLL-BLUE</span>
      </span>
      <span className="annotation absolute bottom-5 left-3.5 text-sm">{done ? "26 rolls" : "2 rolls, low"}</span>
      <span className={cn(styles.moves, OFF_RIGHT, "absolute right-0 bottom-3 flex justify-end pr-3")}>
        <span className="flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">{done ? "Received" : "Receive 24"}</span>
      </span>
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-1.5 overflow-hidden bg-muted">
        <span className={cn(styles.moves, "block h-full w-full -translate-x-[94%] bg-foreground group-data-done/copy:-translate-x-[30%]")} />
      </span>
    </span>
  );
}

function TaskCard({ done }: { done: boolean }) {
  return (
    // The corner is cut from a layer behind, so nothing clips the button's focus outline.
    <span className={cn(FACE, "rounded-none [clip-path:polygon(0_0,100%_0,100%_calc(100%-14px),calc(100%-14px)_100%,0_100%)]")}>
      <span className="flex h-full items-center gap-3 px-3.5">
        <span aria-hidden className="flex size-6 shrink-0 items-center justify-center border-2 border-muted-foreground">
          <CheckIcon strokeWidth={3} className={cn(styles.moves, "size-4 opacity-0 group-data-done/copy:opacity-100")} />
        </span>
        <span className="flex min-w-0 flex-col gap-1.5">
          <span className="relative w-fit overflow-hidden font-medium">
            Print the badges
            <span aria-hidden className={cn(styles.moves, "absolute top-1/2 left-0 h-0.5 w-full -translate-x-[101%] bg-foreground group-data-done/copy:translate-x-0")} />
          </span>
          <span className="annotation text-muted-foreground">{done ? "Done" : "Today"} #event</span>
        </span>
      </span>
      <span className={cn(styles.moves, OFF_RIGHT, "absolute inset-y-0 right-0 flex items-center gap-1 bg-muted px-3 text-foreground")}>
        <CalendarIcon aria-hidden className="mx-1.5 size-4" />
        <PlayIcon aria-hidden className="mx-1.5 size-4" />
      </span>
    </span>
  );
}

export const EXAMPLES: Example[] = [
  { id: "room", tab: "Room", action: "Book Cedar room, 10:00 to 10:30", Card: RoomCard },
  { id: "stock", tab: "Stock", action: "Receive 24 blue centrefeed rolls", Card: StockRow },
  { id: "task", tab: "Task", action: "Mark Print the badges as done", Card: TaskCard },
];
