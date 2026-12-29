import { useId } from "react";
import { Row } from "./booking-details";
import { Button } from "./button";
import { ROOMS } from "./data.mjs";
import { Icon } from "./icons";
import { peopleLabel } from "./rooms";
import { formatDay, formatDuration, formatTimeRange, minutesBetween, officeDay } from "./time.mjs";
import type { Booking } from "./types";

/** What was just booked, in the dialog that booked it. */
export function BookingConfirmed({ booking, onDone, onShowBookings }: { booking: Booking; onDone: () => void; onShowBookings: () => void }) {
  const summaryId = useId();
  return (
    <>
      <div id={summaryId}>
        <p className="flex items-center gap-3 rounded-lg bg-(--success-soft) p-3 text-base font-semibold break-words text-(--success)">
          <Icon name="check" size={20} />
          <span className="min-w-0">{booking.title}</span>
        </p>
        <dl className="mt-4 divide-y divide-border border-y border-border">
          <Row label="Room">{ROOMS.find((room) => room.id === booking.room_id)?.name}</Row>
          <Row label="Date">{formatDay(officeDay(booking.start_at))}</Row>
          <Row label="Time">
            {formatTimeRange(booking.start_at, booking.end_at)}
            <span className="text-muted-foreground"> · {formatDuration(minutesBetween(booking.start_at, booking.end_at))}</span>
          </Row>
          {booking.attendee_count && <Row label="Attendees">{peopleLabel(booking.attendee_count)}</Row>}
        </dl>
      </div>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button onClick={onShowBookings}>View my bookings</Button>
        {/* Focused as it appears, so a screen reader hears what was booked. */}
        <Button variant="primary" onClick={onDone} autoFocus aria-describedby={summaryId}>
          Done
        </Button>
      </div>
    </>
  );
}
