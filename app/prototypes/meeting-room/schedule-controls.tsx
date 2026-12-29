import { useRef, useState, type ReactNode } from "react";
import { isValidDay } from "./time.mjs";
import { Icon } from "./icons";

const SEGMENT_GROUP = "inline-flex shrink-0 overflow-hidden rounded-md border border-input bg-card";
const SEGMENT_BASE =
  "inline-flex min-w-11 items-center justify-center gap-1.5 px-3 font-semibold focus-visible:outline-offset-[-3px] [&+&]:border-l [&+&]:border-border";
const SEGMENT = `${SEGMENT_BASE} hover:bg-secondary active:bg-muted`;

/** Day or Week. */
export function ViewSwitch({ view, onChange }: { view: "day" | "week"; onChange: (view: "day" | "week") => void }) {
  return (
    <div role="group" aria-label="View" className={SEGMENT_GROUP}>
      {(["day", "week"] as const).map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={view === item}
          onClick={() => onChange(item)}
          // The selected view has no hover or pressed fill: those would put its white label on a light background.
          className={`${view === item ? `${SEGMENT_BASE} bg-foreground text-background` : SEGMENT} h-11`}
        >
          {item === "day" ? "Day" : "Week"}
        </button>
      ))}
    </div>
  );
}

interface DateStepperProps {
  unit: "day" | "week";
  /** The current day (or week) is shown: Today is marked, and pressing it brings the current time into view. */
  isCurrent: boolean;
  onStep: (direction: -1 | 1) => void;
  onToday: () => void;
  touch?: boolean;
}

/**
 * Previous, Today and Next. Today is never disabled: on another date it goes to
 * today; on today it brings the current time back into view. On today it carries
 * aria-current="date" and a small terracotta dot.
 */
export function DateStepper({ unit, isCurrent, onStep, onToday, touch = false }: DateStepperProps) {
  const height = "h-11";
  return (
    <div role="group" aria-label="Change date" className={`${SEGMENT_GROUP} ${touch ? "flex-1" : ""}`}>
      <button type="button" aria-label={`Previous ${unit}`} onClick={() => onStep(-1)} className={`${SEGMENT} ${height}`}>
        <Icon name="chevron-left" />
      </button>
      <button
        type="button"
        aria-current={isCurrent ? "date" : undefined}
        title={isCurrent ? "Show the current time" : "Go to today"}
        onClick={onToday}
        className={`${SEGMENT} ${height} ${touch ? "flex-1" : ""}`}
      >
        {isCurrent && <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />}
        Today
      </button>
      <button type="button" aria-label={`Next ${unit}`} onClick={() => onStep(1)} className={`${SEGMENT} ${height}`}>
        <Icon name="chevron-right" />
      </button>
    </div>
  );
}

/**
 * The browser's own date field, so the calendar it opens is the accessible native
 * one (keyboard, screen readers, locale). It sits transparent over a button-styled
 * face; the face carries no name of its own, the field is "Go to date". While it has
 * focus the field shows itself, at least wide enough for a date (over the controls to
 * its left if the face is an icon), so a date typed into it can be seen.
 */
export function DatePicker({
  day,
  onChange,
  showLabel = true,
  touch = false,
}: {
  day: string
  onChange: (day: string) => void
  showLabel?: boolean
  touch?: boolean
}) {
  // A date being typed is a draft: the field reports a date after every digit (the year
  // passes through 0002, 0020 and 0202 on the way to 2026), and moving the schedule each
  // time would also break the typing. The schedule moves on Enter or on leaving the field;
  // Escape drops the draft. A date picked from the browser's calendar applies at once.
  const [draft, setDraft] = useState<string | null>(null);
  const typing = useRef(false);

  function apply(value: string) {
    setDraft(null);
    if (isValidDay(value) && Number(value.slice(0, 4)) >= 1000 && value !== day) onChange(value);
  }

  return (
    <span className="relative inline-flex shrink-0 rounded-md">
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center gap-[7px] rounded-md border border-input bg-card font-semibold ${
          touch ? "size-11" : `h-11 ${showLabel ? "px-3.5 max-[1099px]:w-11 max-[1099px]:px-0" : "w-11"}`
        }`}
      >
        <Icon name="calendar" />
        {showLabel && <span className="max-[1099px]:hidden">Go to date</span>}
      </span>
      <input
        type="date"
        aria-label="Go to date"
        value={draft ?? day}
        onKeyDown={(event) => {
          if (event.key === "Enter" && draft !== null) {
            apply(draft);
          } else if (event.key === "Escape" && draft !== null) {
            event.preventDefault();
            setDraft(null);
          }
          // Digits, deleting, and Up/Down in a part of the date edit it; anything else (such as
          // Alt+Down or Space, which open the calendar) does not.
          const plain = !event.altKey && !event.ctrlKey && !event.metaKey;
          typing.current = plain && (/^\d$/.test(event.key) || ["Backspace", "Delete", "ArrowUp", "ArrowDown"].includes(event.key));
        }}
        onPointerDown={() => {
          typing.current = false;
        }}
        onChange={(event) => {
          if (typing.current) setDraft(event.target.value);
          else apply(event.target.value);
        }}
        // Leaving the field applies a finished date; an unfinished one is dropped.
        onBlur={() => {
          if (draft !== null) apply(draft);
        }}
        onClick={(event) => {
          // Open the calendar on a click anywhere on the face, where the browser supports it.
          try {
            event.currentTarget.showPicker?.();
          } catch {
            // Not allowed here (e.g. inside a cross-origin frame): the field still works by keyboard.
          }
        }}
        // 16px text on phones: mobile Safari zooms into any field smaller than that.
        className={`absolute inset-y-0 right-0 w-full cursor-pointer rounded-md border border-input bg-card px-2 font-semibold tabular-nums opacity-0 focus:z-10 focus:min-w-[10.5rem] focus:cursor-text focus:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          touch ? "text-base" : "text-sm"
        }`}
      />
    </span>
  );
}

/** The room shown in the Week view (and on phones), as a button that opens the room picker. */
export function RoomButton({ label, children, onClick }: { label: string; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={label}
      onClick={onClick}
      data-room-button
      className="inline-flex h-11 max-w-60 shrink-0 items-center gap-[7px] rounded-md border border-input bg-card px-3.5 font-semibold hover:border-muted-foreground hover:bg-secondary active:bg-muted"
    >
      <Icon name="door" />
      <span className="truncate">{children}</span>
      <Icon name="chevron-down" />
    </button>
  );
}
