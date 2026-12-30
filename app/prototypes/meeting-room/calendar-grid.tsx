import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { BookingBlock } from "./booking-block";
import type { Availability, Room, ScheduledBooking } from "./types";
import { minutesFromTop, ROW_PX, type GridSpan } from "./calendar";
import { bookableRanges, startOptions } from "./ranges.mjs";
import { formatDay, formatTime, officeDay, officeMidnight } from "./time.mjs";
import { Icon } from "./icons";
import theme from "./theme.module.css";
import { useFitContent } from "./use-fit-content";
import { AXIS_PX, useScrollMode } from "./use-scroll-mode";

const MINUTE = 60_000;
const AXIS = `${AXIS_PX}px`;

export interface CalendarColumn {
  key: string;
  room: Room;
  day: string;
  data: Availability;
  /** The column's accessible name: the room (Day view) or the room and day (Week view). */
  label: string;
  header: ReactNode;
}

interface CalendarGridProps {
  label: string;
  columns: CalendarColumn[];
  span: GridSpan & { offsets: Map<string, number> };
  now: number;
  /** Narrow columns (the Week view, and every view below 1100px): short times in 30-minute blocks. */
  narrow: boolean;
  /**
   * The narrowest a column may be. When they cannot all be this wide, the calendar
   * scrolls inside itself. Left out (Week view): the columns share the width.
   */
  minColumnPx?: number;
  headRef: RefObject<HTMLDivElement | null>;
  bodyRef: RefObject<HTMLDivElement | null>;
  onBook: (room: Room, day: string, start: number) => void;
  onOpen: (booking: ScheduledBooking, room: Room) => void;
}

/**
 * The room calendar: a time axis and one column per room (Day view) or per day (Week view).
 *
 * - Booked time: other people's in a neutral fill with a dark edge; yours in soft clay with
 *   a terracotta edge and "Yours"; ended bookings flat with an outline and "Ended".
 * - Free time that can still be booked: one button per half hour, always showing a plus and
 *   its time, quietly; hover and focus add a fill and an outline. One Tab stop for all of
 *   them; the arrow keys move between times and columns.
 * - The current time: a terracotta line across today's columns, its time in the axis.
 *
 * The page scrolls, not the calendar: its header row stays pinned below the toolbar, and a
 * booking partly scrolled away keeps its title in view. When the rooms cannot all be
 * `minColumnPx` wide, the calendar is its own scroll area instead, with the room names
 * pinned at its top and the times at its left.
 */
export function CalendarGrid({
  label,
  columns,
  span,
  now,
  narrow,
  minColumnPx,
  headRef,
  bodyRef,
  onBook,
  onOpen,
}: CalendarGridProps) {
  const slotMs = span.slotMinutes * MINUTE;
  const rows = Math.max(1, Math.round((span.end - span.start) / slotMs));
  const y = (minutes: number) => (minutes / span.slotMinutes) * ROW_PX;
  const section = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const scroll = useScrollMode(columns.length, minColumnPx, { section, scroller, head: headRef });
  const template = `${AXIS} repeat(${columns.length}, minmax(${scroll.on ? `${minColumnPx}px` : "0"}, 1fr))`;
  // Scroll mode: the grid is at least this wide, so its pinned header's background spans it.
  const gridWidth = scroll.on ? { minWidth: scroll.needed } : undefined;
  const noteId = useId();

  // Scroll mode: the browser scrolls a focused slot or booking into view without knowing
  // about the pinned axis and headers (it ignores scroll-padding on focus), so it can stop
  // under them, or only partly in view. Afterwards, move it fully clear (8px gap).
  function keepClearOfPinned(event: FocusEvent<HTMLDivElement>) {
    const area = event.currentTarget;
    const target = event.target as HTMLElement;
    if (!target.closest("[data-slot], [data-booking]")) return;
    requestAnimationFrame(() => {
      const box = target.getBoundingClientRect();
      const edge = area.getBoundingClientRect();
      const left = box.left - (edge.left + AXIS_PX);
      const right = box.right - (edge.left + area.clientWidth);
      const top = box.top - (edge.top + scroll.headHeight);
      const bottom = box.bottom - (edge.top + area.clientHeight);
      const dx = left < 0 ? left - 8 : right > 0 ? right + 8 : 0;
      const dy = top < 0 ? top - 8 : bottom > 0 ? bottom + 8 : 0;
      if (dx || dy) area.scrollBy?.({ left: dx, top: dy });
    });
  }
  const todayDay = officeDay(now);

  // Every bookable slot, per column: the same times the booking form offers.
  const slotsByColumn = columns.map((column, index) =>
    column.day < todayDay
      ? []
      : startOptions(bookableRanges(column.data, now), column.data.slot_minutes).map((start) => ({
          key: `${index}:${start}`,
          start,
          minutes: minutesFromTop(start, span.offsets.get(column.day)!),
        })),
  );
  const allSlots = slotsByColumn.flat();
  // With its place, so when its slot goes (booked, or its time has passed) the tab stop
  // moves to the next slot of the same column rather than back to the first room.
  const [active, setActive] = useState<{ key: string; column: number; minutes: number } | null>(null);
  const sameColumn = active ? slotsByColumn[active.column] ?? [] : [];
  const activeKey = allSlots.some((slot) => slot.key === active?.key)
    ? active?.key
    : (sameColumn.find((slot) => slot.minutes >= active!.minutes) ?? sameColumn[sameColumn.length - 1] ?? allSlots[0])?.key;

  // What the blocks show: fitting runs again only when this changes (or the size, or the fonts).
  const content = `${narrow}|${columns.map((column) => `${column.key}:${column.data.bookings.map((booking) => `${booking.id}/${booking.title}/${booking.start_at}/${Date.parse(booking.end_at) <= now ? "ended" : ""}`).join(",")}`).join(";")}|${todayDay}`;
  useFitContent(bodyRef, content);

  // A slot that had keyboard focus and has just disappeared (the clock moved past it, or a
  // refresh booked it) hands focus to the slot that replaces it, instead of dropping it on the page.
  const focusedSlot = useRef<string | null>(null);
  useLayoutEffect(() => {
    const key = focusedSlot.current;
    if (!key || allSlots.some((slot) => slot.key === key)) return;
    focusedSlot.current = null;
    const current = document.activeElement;
    if (current && current !== document.body && current.isConnected) return;
    bodyRef.current?.querySelector<HTMLElement>(`[data-slot="${activeKey}"]`)?.focus();
  });
  function remember(target: HTMLElement) {
    const key = target.dataset.slot;
    if (!key) return;
    focusedSlot.current = key;
    if (key !== active?.key) setActive({ key, column: Number(target.dataset.column), minutes: Number(target.dataset.minutes) });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-slot]");
    if (!target) return;
    const column = Number(target.dataset.column);
    const list = slotsByColumn[column];
    const index = list.findIndex((slot) => slot.key === target.dataset.slot);
    let next: (typeof list)[number] | undefined;
    if (event.key === "ArrowDown") next = list[index + 1];
    if (event.key === "ArrowUp") next = list[index - 1];
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const step = event.key === "ArrowRight" ? 1 : -1;
      const minutes = list[index].minutes;
      for (let other = column + step; other >= 0 && other < slotsByColumn.length && !next; other += step) {
        const candidates = slotsByColumn[other];
        next = candidates.find((slot) => slot.minutes >= minutes) ?? candidates[candidates.length - 1];
      }
    }
    if (!next) return;
    event.preventDefault();
    bodyRef.current?.querySelector<HTMLElement>(`[data-slot="${next.key}"]`)?.focus();
  }

  // The current time, where it falls inside the columns shown.
  const nowColumns = columns
    .map((column, index) => ({ column, index }))
    .filter(({ column }) => column.day === todayDay);
  const nowMinutes = nowColumns.length ? minutesFromTop(now, span.offsets.get(todayDay)!) : -1;
  const showNow = nowMinutes > 0 && nowMinutes < rows * span.slotMinutes;

  // Hour labels on the axis, at each whole hour inside the span (Kuwait time).
  const hours: { minutes: number; label: string }[] = [];
  const midnight = officeMidnight(officeDay(span.start));
  const firstHour = midnight + Math.ceil((span.start - midnight) / (60 * MINUTE)) * 60 * MINUTE;
  for (let at = firstHour; at < span.end; at += 60 * MINUTE) {
    const minutes = (at - span.start) / MINUTE;
    if (showNow && Math.abs(minutes - nowMinutes) < 15) continue; // the now tag sits there
    hours.push({ minutes, label: formatTime(at) });
  }

  return (
    <section
      ref={section}
      aria-label={label}
      aria-describedby={scroll.on ? noteId : undefined}
      className="rounded-[10px] border border-border bg-card"
    >
      {scroll.on && (
        <p id={noteId} className="border-b border-border px-4 py-2 text-[0.8125rem] text-muted-foreground">
          {columns.length} rooms. Scroll sideways to see them all; the arrow keys also move between rooms.
        </p>
      )}
      <div className="relative">
      <div
        ref={scroller}
        data-calendar-scroll={scroll.on ? "" : undefined}
        onFocus={scroll.on ? keepClearOfPinned : undefined}
        className={scroll.on ? theme.scroller : undefined}
        // Booking titles pin just below the room headers of this scroll area.
        style={
          scroll.on
            ? ({ maxHeight: "calc(100dvh - var(--head-top, 112px) - 16px)", "--grid-top": `${scroll.headHeight}px` } as CSSProperties)
            : undefined
        }
      >
      <div
        ref={headRef}
        className={`sticky z-20 grid border-b border-border bg-card ${
          scroll.on ? "top-0" : "top-[var(--head-top,112px)] rounded-t-[10px] shadow-[0_-6px_0_var(--background)]"
        }`}
        style={{ gridTemplateColumns: template, ...gridWidth }}
      >
        <div
          className={`flex items-end justify-end pr-2.5 pb-2.5 text-xs font-semibold tracking-[0.02em] text-muted-foreground ${
            scroll.on ? "sticky left-0 z-[1] bg-card" : ""
          }`}
        >
          Time
        </div>
        {columns.map((column) => (
          <div key={column.key} className="min-w-0 border-l border-border">
            {column.header}
          </div>
        ))}
      </div>

      <div
        ref={bodyRef}
        onKeyDown={onKeyDown}
        onFocus={(event) => remember(event.target)}
        onBlur={(event) => {
          // Focus moving elsewhere on purpose (a dialog, the toolbar) is not a slot disappearing.
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) focusedSlot.current = null;
        }}
        className="relative grid"
        style={{ gridTemplateColumns: template, height: rows * ROW_PX, ...gridWidth }}
      >
        {/* The time axis. In scroll mode it stays on the left, over the rooms scrolling under it. */}
        <div
          aria-hidden="true"
          className={scroll.on ? "sticky left-0 z-[6] bg-card shadow-[1px_0_0_var(--border)]" : "relative"}
        >
          {hours.map((hour) => (
            <span
              key={hour.minutes}
              className={`absolute right-2.5 w-11 text-right text-xs font-medium text-muted-foreground ${
                hour.minutes === 0 ? "" : "-translate-y-1/2"
              }`}
              style={{ top: hour.minutes === 0 ? 4 : y(hour.minutes) }}
            >
              {hour.label}
            </span>
          ))}
          {/* The current time, in the axis (so it stays with it when the rooms scroll). */}
          {showNow && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1 z-[4] -translate-y-1/2 rounded bg-primary px-1.5 py-0.5 text-xs font-bold text-primary-foreground"
              style={{ top: y(nowMinutes) }}
            >
              {formatTime(now)}
            </span>
          )}
        </div>

        {/* Hour lines and half-hour rules, behind every column. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0" style={{ left: AXIS }}>
          {Array.from({ length: rows }, (_, index) => {
            const at = span.start + index * slotMs;
            const onTheHour = formatTime(at).endsWith(":00");
            return (
              <div
                key={index}
                className={`absolute inset-x-0 border-t ${onTheHour ? "border-border" : "border-(--rule)"}`}
                style={{ top: index * ROW_PX }}
              />
            );
          })}
        </div>

        {columns.map((column, columnIndex) => {
          const columnStart = span.offsets.get(column.day)!;
          const pastTo =
            column.day < todayDay || !column.data.window
              ? rows * ROW_PX
              : column.day === todayDay
                ? Math.min(rows * ROW_PX, Math.max(0, y(minutesFromTop(now, columnStart))))
                : 0;
          const bookings = new Map(column.data.bookings.map((booking) => [booking.id, booking]));
          const dayName = formatDay(column.day);
          return (
            <div key={column.key} role="group" aria-label={column.label} className="relative min-w-0 border-l border-border">
              {pastTo > 0 && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bg-(--past) opacity-85" style={{ height: pastTo }} />
              )}

              {slotsByColumn[columnIndex].map((slot) => (
                <button
                  key={slot.key}
                  type="button"
                  data-slot={slot.key}
                  data-column={columnIndex}
                  data-minutes={slot.minutes}
                  data-room={column.room.id}
                  data-day={column.day}
                  data-start={slot.start}
                  tabIndex={slot.key === activeKey ? 0 : -1}
                  onClick={() => onBook(column.room, column.day, slot.start)}
                  aria-label={`Book ${column.room.name} from ${formatTime(slot.start)}, ${dayName}`}
                  className="absolute inset-x-[3px] z-[2] flex h-[46px] items-center gap-1.5 rounded-[5px] px-2.5 text-left text-[0.8125rem] font-medium text-muted-foreground hover:bg-accent hover:text-(--primary-strong) hover:shadow-[inset_0_0_0_1px_var(--clay-line)] focus-visible:bg-accent focus-visible:text-(--primary-strong) focus-visible:outline-offset-[-2px] active:bg-(--clay)"
                  style={{ top: y(slot.minutes) }}
                >
                  <Icon name="plus" size={14} />
                  {formatTime(slot.start)}
                </button>
              ))}

              {column.data.intervals.map((interval) => {
                if (interval.status !== "booked" || !interval.booking_id) return null;
                const booking = bookings.get(interval.booking_id);
                if (!booking) return null;
                const top = y(minutesFromTop(interval.start_at, columnStart));
                const height = y(minutesFromTop(interval.end_at, columnStart)) - top - 2;
                return (
                  <BookingBlock
                    key={booking.id}
                    booking={booking}
                    day={column.day}
                    top={top + 1}
                    height={height}
                    ended={Date.parse(booking.end_at) <= now}
                    narrow={narrow}
                    onOpen={() => onOpen(booking, column.room)}
                  />
                );
              })}
            </div>
          );
        })}

        {showNow &&
            nowColumns.map(({ index }) => (
              <div
                key={index}
                aria-hidden="true"
                data-now
                className="pointer-events-none absolute z-[1] h-0 border-t-2 border-primary"
                style={
                  columns.length === nowColumns.length
                    ? { top: y(nowMinutes), left: AXIS, right: 0 }
                    : {
                        top: y(nowMinutes),
                        left: `calc(${AXIS} + (100% - ${AXIS}) / ${columns.length} * ${index})`,
                        width: `calc((100% - ${AXIS}) / ${columns.length})`,
                      }
                }
              />
            ))}
      </div>
      </div>
      {/* More rooms off to the side: the grid fades out on that side (the note says it in words). */}
      {scroll.before && (
        <span
          aria-hidden="true"
          data-calendar-more="before"
          className="pointer-events-none absolute top-0 z-30 w-8 bg-linear-to-r from-card to-transparent"
          style={{ left: AXIS, bottom: scroll.bar.bottom }}
        />
      )}
      {scroll.after && (
        <span
          aria-hidden="true"
          data-calendar-more="after"
          className="pointer-events-none absolute top-0 z-30 w-8 bg-linear-to-l from-card to-transparent"
          style={{ right: scroll.bar.right, bottom: scroll.bar.bottom }}
        />
      )}
      </div>

      <ul
        aria-label="Legend"
        className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border px-4 py-2.5 text-[0.8125rem] text-muted-foreground"
      >
        <li className="inline-flex items-center gap-[7px]">
          <Icon name="plus" size={14} />
          Available: select a half hour
        </li>
        <LegendItem swatch="bg-(--booked) shadow-[inset_4px_0_0_var(--booked-edge)]">Booked</LegendItem>
        <LegendItem swatch="bg-(--own) shadow-[inset_4px_0_0_var(--own-edge)]">Your booking</LegendItem>
        <LegendItem swatch="bg-(--past) shadow-[inset_0_0_0_1px_var(--past-line)]">Ended</LegendItem>
      </ul>
    </section>
  );
}

function LegendItem({ swatch, children }: { swatch: string; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-[7px]">
      <span aria-hidden="true" className={`inline-block h-3.5 w-4 rounded-[3px] ${swatch}`} />
      {children}
    </li>
  );
}
