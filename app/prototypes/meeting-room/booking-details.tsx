import { useId, useState, type ReactNode } from "react";
import { findMine } from "./bookings.mjs";
import { Button } from "./button";
import { ROOMS } from "./data.mjs";
import { Dialog } from "./dialog";
import { peopleLabel } from "./rooms";
import { StatusBadge } from "./status-badge";
import { formatDay, formatDuration, formatEndTime, formatTimeRange, minutesBetween, officeDay } from "./time.mjs";
import type { ScheduledBooking } from "./types";
import type { BookingStore } from "./use-bookings";

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/**
 * One booking. Everyone sees when, where and who; its owner also sees the
 * attendees and the description, and can cancel it until it ends, in two steps.
 */
export function BookingDetails({
  booking,
  roomId,
  store,
  now,
  onClose,
  onCancelled,
}: {
  booking: ScheduledBooking;
  roomId: string;
  store: BookingStore;
  now: number;
  onClose: () => void;
  onCancelled: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const confirmId = useId();
  const own = booking.is_mine ? findMine(store.state, booking.id) : undefined;
  const status = own?.status ?? "confirmed";
  const started = Date.parse(booking.start_at) <= now;
  const ended = Date.parse(booking.end_at) <= now;
  const time = formatTimeRange(booking.start_at, booking.end_at);

  return (
    <Dialog title={booking.title} onClose={onClose}>
      <dl className="divide-y divide-border border-y border-border">
        <Row label="Date">{formatDay(officeDay(booking.start_at))}</Row>
        <Row label="Time">
          {time}
          <span className="text-muted-foreground"> · {formatDuration(minutesBetween(booking.start_at, booking.end_at))}</span>
        </Row>
        <Row label="Room">{ROOMS.find((room) => room.id === roomId)?.name}</Row>
        <Row label="Booked by">
          {booking.booked_by}
          {own && <span className="text-muted-foreground"> (you)</span>}
        </Row>
        {own?.attendee_count && <Row label="Attendees">{peopleLabel(own.attendee_count)}</Row>}
        <Row label="Status">
          <StatusBadge status={status} ended={ended} inProgress={started} />
        </Row>
        {own && (
          <Row label="Description">
            {own.description ? <span className="whitespace-pre-wrap">{own.description}</span> : <span className="text-muted-foreground">No description</span>}
          </Row>
        )}
      </dl>

      {confirming ? (
        <div role="group" aria-labelledby={confirmId} className="mt-5 rounded-lg border border-destructive/30 bg-(--destructive-soft) p-4">
          <p id={confirmId} className="font-semibold text-destructive">
            Cancel this booking?
          </p>
          <p className="mt-1">
            {started ? `The rest of it, until ${formatEndTime(booking.end_at)},` : time} will become free for others to book.
          </p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button onClick={() => setConfirming(false)} autoFocus>
              Keep booking
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                store.cancel(booking.id);
                onCancelled();
              }}
            >
              Yes, cancel booking
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
          {own && status === "confirmed" && !ended && (
            <Button variant="danger-outline" onClick={() => setConfirming(true)}>
              Cancel booking
            </Button>
          )}
          <Button onClick={onClose} className="sm:ml-auto">
            Close
          </Button>
        </div>
      )}
    </Dialog>
  );
}
