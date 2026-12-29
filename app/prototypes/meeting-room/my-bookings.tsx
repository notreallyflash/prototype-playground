import { useId, useState, type ReactNode } from "react";
import { BookingDetails } from "./booking-details";
import { myBookings } from "./bookings.mjs";
import { Button } from "./button";
import { ROOMS, VISITOR } from "./data.mjs";
import { Icon } from "./icons";
import { peopleLabel } from "./rooms";
import { StatusBadge } from "./status-badge";
import { addDays, describeBooking, formatDay, formatDayShort, formatDuration, formatEndTime, formatTime, minutesBetween, officeDay } from "./time.mjs";
import type { Booking } from "./types";
import type { BookingStore } from "./use-bookings";

type Scope = "upcoming" | "past";

const SCOPES: { scope: Scope; label: string }[] = [
  { scope: "upcoming", label: "Upcoming" },
  // Cancelled bookings are listed here even when their date is still ahead.
  { scope: "past", label: "Past & cancelled" },
];

const MONTH = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "short" });

function groupByDay(bookings: Booking[]): { day: string; bookings: Booking[] }[] {
  const groups: { day: string; bookings: Booking[] }[] = [];
  for (const booking of bookings) {
    const day = officeDay(booking.start_at);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.bookings.push(booking);
    else groups.push({ day, bookings: [booking] });
  }
  return groups;
}

function BookingRow({ booking, now, onOpen }: { booking: Booking; now: number; onOpen: () => void }) {
  const cancelled = booking.status === "cancelled";
  const status = <StatusBadge status={booking.status} ended={Date.parse(booking.end_at) <= now} inProgress={Date.parse(booking.start_at) <= now} />;
  return (
    <li>
      <button type="button" onClick={onOpen} className="group flex w-full items-center gap-4 px-4 py-3.5 text-left hover:bg-secondary focus-visible:outline-offset-[-3px] active:bg-muted sm:px-5">
        <span className="sr-only">{formatDayShort(officeDay(booking.start_at))}, </span>
        <span className="w-14 shrink-0 border-r border-border pr-4 leading-tight">
          <span className={`block text-base font-semibold ${cancelled ? "text-muted-foreground" : ""}`}>{formatTime(booking.start_at)}</span>
          <span className="block text-xs whitespace-nowrap text-muted-foreground"> – {formatEndTime(booking.end_at)}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate font-semibold ${cancelled ? "text-muted-foreground line-through" : ""}`}>{booking.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Icon name="door" size={12} />
              {ROOMS.find((room) => room.id === booking.room_id)?.name}
            </span>
            <span className="flex items-center gap-1.5">
              <Icon name="clock" size={12} />
              {formatDuration(minutesBetween(booking.start_at, booking.end_at))}
            </span>
            {booking.attendee_count !== null && (
              <span className="flex items-center gap-1.5">
                <Icon name="users" size={12} />
                {peopleLabel(booking.attendee_count)}
              </span>
            )}
            {/* On a phone the status sits below the title, which gets the full width. */}
            <span className="sm:hidden">{status}</span>
          </span>
        </span>
        <span className="hidden sm:inline-flex">{status}</span>
        <Icon name="chevron-right" className="text-muted-foreground group-hover:text-foreground" />
      </button>
    </li>
  );
}

function DayGroup({ day, today, children }: { day: string; today: string; children: ReactNode }) {
  const headingId = useId();
  const relative = day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : day === addDays(today, -1) ? "Yesterday" : null;
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-3 flex items-center gap-3">
        <span aria-hidden="true" className="flex w-10 shrink-0 flex-col overflow-hidden rounded-md border border-border bg-card text-center">
          <span className="bg-primary text-[0.625rem] leading-4 font-semibold tracking-wide text-primary-foreground uppercase">{MONTH.format(new Date(`${day}T00:00:00Z`))}</span>
          <span className="leading-6 font-semibold">{Number(day.slice(8))}</span>
        </span>
        <h3 id={headingId} className="flex flex-wrap items-center gap-x-2 font-semibold">
          {formatDay(day)}
          {relative && <span className="rounded-full bg-(--clay) px-2 py-0.5 text-xs font-semibold text-(--primary-strong)">{relative}</span>}
        </h3>
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">{children}</ul>
    </section>
  );
}

/** The visitor's own bookings: still to come, or ended and cancelled. */
export function MyBookings({ store, now, onNotice, onShowSchedule }: { store: BookingStore; now: number; onNotice: (message: string | null) => void; onShowSchedule: () => void }) {
  const [scope, setScope] = useState<Scope>("upcoming");
  const [open, setOpen] = useState<Booking | null>(null);
  const bookings = myBookings(scope, store.state, now);

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 pb-8 sm:px-6 sm:pt-8 sm:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 tabIndex={-1} data-page-heading className="text-2xl font-semibold tracking-tight outline-hidden">
          My Bookings
        </h2>
        <Button onClick={onShowSchedule}>
          <Icon name="timeline" />
          Go to schedule
        </Button>
      </div>

      <div className="mt-5 inline-flex rounded-lg border border-border bg-card p-1" role="group" aria-label="Which bookings to show">
        {SCOPES.map((item) => (
          <button
            key={item.scope}
            type="button"
            aria-pressed={scope === item.scope}
            onClick={() => {
              onNotice(null);
              setScope(item.scope);
            }}
            className={`flex h-11 items-center rounded-md px-4 font-medium ${
              scope === item.scope ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground active:bg-border"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-8">
        {bookings.length === 0 && (
          <p className="rounded-xl border border-border bg-card px-5 py-6 text-center text-muted-foreground">
            {scope === "upcoming" ? "You have no upcoming bookings." : "Bookings appear here once they have ended or been cancelled."}
          </p>
        )}
        {groupByDay(bookings).map((group) => (
          <DayGroup key={group.day} day={group.day} today={officeDay(now)}>
            {group.bookings.map((booking) => (
              <BookingRow key={booking.id} booking={booking} now={now} onOpen={() => setOpen(booking)} />
            ))}
          </DayGroup>
        ))}
      </div>

      {open && (
        <BookingDetails
          booking={{ ...open, booked_by: VISITOR, is_mine: true }}
          roomId={open.room_id}
          store={store}
          now={now}
          onClose={() => setOpen(null)}
          onCancelled={() => {
            setOpen(null);
            onNotice(describeBooking("Cancelled", open));
            // Its row is gone from this list.
            requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-page-heading]")?.focus());
          }}
        />
      )}
    </div>
  );
}
