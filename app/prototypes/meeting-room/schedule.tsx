import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookingDetails } from "./booking-details";
import { availability, freeStarts, nextFree } from "./bookings.mjs";
import { Button } from "./button";
import { CalendarGrid, type CalendarColumn } from "./calendar-grid";
import { formatDayNoYear, formatWeekRange, gridSpan, ROW_PX, weekDays, weekStart } from "./calendar";
import { DayColumnHeader, RoomColumnHeader } from "./column-headers";
import { ROOMS } from "./data.mjs";
import { Icon } from "./icons";
import { MobileSchedule } from "./mobile-schedule";
import { NewBooking } from "./new-booking";
import { Notice } from "./notice";
import { RoomPicker } from "./room-picker";
import { DatePicker, DateStepper, RoomButton, ViewSwitch } from "./schedule-controls";
import { addDays, describeBooking, formatDay, formatDayShort, officeDay } from "./time.mjs";
import type { Place, ScheduledBooking } from "./types";
import type { BookingStore } from "./use-bookings";
import { PHONE_QUERY, prefersReducedMotion, useMediaQuery } from "./use-media-query";

/** The narrowest a room's column may be in the Day view: name, title, time and "Yours" fit. */
const DAY_COLUMN_MIN_PX = 168;

type Open = { kind: "new"; roomId: string; day: string; start?: number } | { kind: "details"; booking: ScheduledBooking; roomId: string } | { kind: "rooms" } | null;

interface ScheduleProps {
  store: BookingStore;
  now: number;
  place: Place;
  onPlace: (place: Place) => void;
  onNotice: (message: string | null) => void;
  onShowBookings: () => void;
}

/**
 * Atrium's room schedule: every room on one day, or one room through a week;
 * on a phone, one room's day. Choosing free time books it, choosing a booking
 * shows its details.
 */
export function Schedule({ store, now, place, onPlace, onNotice, onShowBookings }: ScheduleProps) {
  const [open, setOpen] = useState<Open>(null);
  const phone = useMediaQuery(PHONE_QUERY);
  const view = phone ? "day" : place.view;
  const today = officeDay(now);
  const day = place.day ?? today;
  const room = ROOMS.find((item) => item.id === place.roomId) ?? ROOMS[0];

  const isPast = view === "week" ? weekDays(day)[6] < today : day < today;
  const isCurrent = view === "week" ? weekStart(day) === weekStart(today) : day === today;
  const next = nextFree(day < today ? today : day, room.id, store.state, now);

  // ---- Focus after a dialog closes ----
  // The browser returns it to what opened the dialog. When that is gone (time that was just
  // booked, a cancelled booking), these say where it goes instead: the first one found.
  const focusNext = useRef<string[]>([]);
  useEffect(() => {
    if (open || focusNext.current.length === 0) return;
    const target = focusNext.current.map((selector) => document.querySelector<HTMLElement>(selector)).find(Boolean);
    focusNext.current = [];
    target?.focus();
  });
  const focusAfter = (...selectors: string[]) => {
    focusNext.current = selectors;
  };

  function show(change: Partial<Place>) {
    onNotice(null);
    const merged = { ...place, ...change };
    onPlace({ ...merged, day: merged.day === today ? null : merged.day });
  }

  // ---- Columns ----
  const columns: CalendarColumn[] = (view === "week" ? weekDays(day).map((at) => ({ day: at, room })) : ROOMS.map((item) => ({ day, room: item }))).map((column) => {
    const data = availability(column.room.id, column.day, store.state);
    return {
      ...column,
      data,
      key: view === "week" ? column.day : column.room.id,
      label: view === "week" ? `${column.room.name}, ${formatDayNoYear(column.day)}` : column.room.name,
      header:
        view === "week" ? (
          <DayColumnHeader day={column.day} data={data} today={today} />
        ) : (
          <RoomColumnHeader
            room={column.room}
            data={data}
            now={now}
            day={day}
            onBook={() => {
              focusAfter(`[data-room-info="${column.room.id}"]`);
              book(column.room.id);
            }}
            onShowWeek={() => {
              focusAfter("[data-room-button]");
              show({ roomId: column.room.id, view: "week" });
            }}
          />
        ),
    };
  });
  const span = gridSpan(columns);

  /** The booking form, on the day shown, or the next day this room has free time. */
  function book(roomId: string) {
    const free = nextFree(day < today ? today : day, roomId, store.state, now);
    onNotice(null);
    setOpen({ kind: "new", roomId: free?.roomId ?? roomId, day: free?.day ?? day });
  }

  // ---- What is pinned above the calendar's rows, and the current time ----
  const root = useRef<HTMLDivElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);

  const measure = useCallback(() => {
    const bar = toolbar.current;
    if (!bar || !root.current) return 0;
    const style = getComputedStyle(bar);
    const trail = document.querySelector<HTMLElement>("[data-trail-header]")?.offsetHeight ?? 0;
    const headTop = style.position === "sticky" ? parseFloat(style.top) + bar.offsetHeight : trail;
    const gridTop = headTop + (head.current?.offsetHeight ?? 0);
    root.current.style.setProperty("--head-top", `${headTop}px`);
    root.current.style.setProperty("--grid-top", `${gridTop}px`);
    return gridTop;
  }, []);
  useLayoutEffect(() => {
    measure();
  });
  useEffect(() => {
    const observer = new ResizeObserver(() => measure());
    for (const element of [toolbar.current, head.current]) if (element) observer.observe(element);
    return () => observer.disconnect();
  }, [measure, phone, view]);

  /** Brings the current time a third of the way down the calendar. `ifHidden`: only when it isn't in view already. */
  const scrollToNow = useCallback(
    (ifHidden: boolean) => {
      const line = body.current?.querySelector<HTMLElement>("[data-now]");
      if (!line || !body.current) return;
      const pinned = measure();
      const box = line.getBoundingClientRect();
      if (ifHidden && box.top > pinned && box.top < window.innerHeight - 2 * ROW_PX) return;
      const behavior = ifHidden || prefersReducedMotion() ? "instant" : "smooth";
      const area = body.current.closest<HTMLElement>("[data-calendar-scroll]");
      if (area) {
        const inside = box.top - body.current.getBoundingClientRect().top;
        area.scrollTo({ top: inside - area.clientHeight / 3, behavior });
        area.scrollIntoView({ block: "nearest", behavior });
      } else {
        window.scrollTo({ top: box.top + window.scrollY - pinned - (window.innerHeight - pinned) / 3, behavior });
      }
    },
    [measure],
  );
  // On opening, and when Today has moved to today; never as the clock ticks.
  const toNow = useRef<"opening" | "today" | null>("opening");
  useEffect(() => {
    if (!toNow.current) return;
    const opening = toNow.current === "opening";
    toNow.current = null;
    scrollToNow(opening);
  }, [day, view, scrollToNow]);

  function goToday() {
    if (!isCurrent) {
      toNow.current = "today";
      show({ day: null });
    } else if (phone) {
      document.querySelector("[data-agenda-now]")?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "instant" : "smooth" });
    } else scrollToNow(false);
  }
  const step = (direction: -1 | 1) => show({ day: addDays(day, direction * (view === "week" ? 7 : 1)) });

  // ---- A day that can't be booked ----
  let closed: string | null = null;
  if (view === "day" && !isPast) {
    const free = (phone ? [room] : ROOMS).some((item) => freeStarts(item.id, day, store.state, now).length > 0);
    const hours = columns[0].data.window;
    if (!hours) closed = "The office is closed on this day.";
    else if (!free && day === today && now > Date.parse(hours.end_at) - 30 * 60_000) closed = "Booking has finished for today.";
    else if (!free) closed = phone ? "This room is fully booked on this day." : "Every room is fully booked on this day.";
  }
  const notices = (
    <>
      {view === "day" && isPast && <Notice tone="warning">This date has passed. You can view it but not book it.</Notice>}
      {closed && (
        <Notice tone="warning" action={next && next.day !== day && <Button onClick={() => show({ day: next.day, roomId: next.roomId })}>Go to {formatDayNoYear(next.day)}</Button>}>
          {closed}
        </Notice>
      )}
    </>
  );

  const dialogs = (
    <>
      {open?.kind === "rooms" && <RoomPicker rooms={ROOMS} selectedId={room.id} onChoose={(roomId) => show({ roomId })} onClose={() => setOpen(null)} />}
      {open?.kind === "new" && (
        <NewBooking
          store={store}
          now={now}
          roomId={open.roomId}
          day={open.day}
          start={open.start}
          onShowBookings={onShowBookings}
          onClose={(booked) => {
            setOpen(null);
            if (!booked) return;
            // Show it on the schedule, wherever it was made.
            focusAfter(`[data-booking="${booked.id}"]`);
            show({ day: officeDay(booked.start_at), roomId: booked.room_id });
          }}
        />
      )}
      {open?.kind === "details" && (
        <BookingDetails
          booking={open.booking}
          roomId={open.roomId}
          store={store}
          now={now}
          onClose={() => setOpen(null)}
          onCancelled={() => {
            // Its place is free again: that is where the visitor was.
            focusAfter(`[data-slot][data-room="${open.roomId}"][data-start="${Date.parse(open.booking.start_at)}"]`, "[data-page-heading]");
            setOpen(null);
            onNotice(describeBooking("Cancelled", open.booking));
          }}
        />
      )}
    </>
  );

  if (phone) {
    return (
      <div ref={root}>
        <MobileSchedule
          room={room}
          day={day}
          data={availability(room.id, day, store.state)}
          now={now}
          notices={notices}
          onPickRoom={() => setOpen({ kind: "rooms" })}
          onBook={(start) => (start === undefined ? book(room.id) : setOpen({ kind: "new", roomId: room.id, day, start }))}
          onOpen={(booking) => setOpen({ kind: "details", booking, roomId: room.id })}
          dateControls={
            <div className="mt-4 mb-1.5 flex flex-wrap items-center gap-2">
              <h2 tabIndex={-1} data-page-heading aria-label={formatDay(day)} className="mb-0.5 basis-full text-xl leading-7 font-semibold tracking-[-0.015em] outline-hidden">
                {formatDayShort(day)}
              </h2>
              <DateStepper unit="day" isCurrent={isCurrent} onStep={step} onToday={goToday} touch />
              <DatePicker day={day} onChange={(to) => show({ day: to })} showLabel={false} touch />
            </div>
          }
        />
        {dialogs}
      </div>
    );
  }

  return (
    <div ref={root}>
      <div
        ref={toolbar}
        className="sticky top-(--trail-header) z-30 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-background px-6 py-2.5 [@media(max-height:560px)]:static"
      >
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
          <h2 tabIndex={-1} data-page-heading className="text-xl leading-7 font-semibold tracking-[-0.015em] whitespace-nowrap outline-hidden">
            {view === "week" ? formatWeekRange(day) : formatDay(day)}
          </h2>
          <span className="text-[0.8125rem] text-muted-foreground">Kuwait time</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {view === "week" && (
            <RoomButton label={`Room: ${room.name}. Change room`} onClick={() => setOpen({ kind: "rooms" })}>
              {room.name}
            </RoomButton>
          )}
          <ViewSwitch view={view} onChange={(to) => show({ view: to })} />
          <DateStepper unit={view} isCurrent={isCurrent} onStep={step} onToday={goToday} />
          <DatePicker day={day} onChange={(to) => show({ day: to })} />
          <Button variant="primary" disabled={isPast} onClick={() => book(room.id)}>
            <Icon name="plus" />
            Book a room
          </Button>
        </div>
      </div>

      <div className="space-y-4 px-6 pb-10">
        {notices}
        {span && (
          <CalendarGrid
            label={view === "week" ? `${room.name}, week of ${formatWeekRange(day)}` : "Room calendar"}
            columns={columns}
            span={span}
            now={now}
            narrow={view === "week"}
            minColumnPx={view === "day" ? DAY_COLUMN_MIN_PX : undefined}
            headRef={head}
            bodyRef={body}
            onBook={(bookingRoom, columnDay, start) => setOpen({ kind: "new", roomId: bookingRoom.id, day: columnDay, start })}
            onOpen={(booking, bookingRoom) => setOpen({ kind: "details", booking, roomId: bookingRoom.id })}
          />
        )}
      </div>
      {dialogs}
    </div>
  );
}
