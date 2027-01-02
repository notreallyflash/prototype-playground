import { useId, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { BookingConfirmed } from "./booking-confirmed";
import { availability, DESCRIPTION_MAX, openWindow, TITLE_MAX } from "./bookings.mjs";
import { Button } from "./button";
import { ROOMS } from "./data.mjs";
import { Dialog } from "./dialog";
import { SelectField, TextAreaField, TextField } from "./field";
import { Notice } from "./notice";
import { bookableRanges, defaultEnd, endOptions, startOptions } from "./ranges.mjs";
import { amenityLabel, capacityText } from "./rooms";
import { formatDay, formatDuration, formatEndTime, formatTime, isValidDay, minutesBetween, officeDay, toApiInstant } from "./time.mjs";
import type { Booking } from "./types";
import type { BookingStore } from "./use-bookings";

interface NewBookingProps {
  store: BookingStore;
  now: number;
  roomId: string;
  day: string;
  /** The free time that was pressed, if one was. */
  start?: number;
  /** Closed: after a booking, with it. */
  onClose: (booked?: Booking) => void;
  onShowBookings: () => void;
}

interface Errors {
  title?: string;
  time?: string;
  attendees?: string;
}

/**
 * Atrium's booking form. Start and end come from the room's free time that
 * day, so a clashing, backwards or past time can't be picked. A time the
 * visitor chose is never swapped for another: if it goes, they choose again.
 */
export function NewBooking({ store, now, roomId, day: initialDay, start: initialStart, onClose, onShowBookings }: NewBookingProps) {
  const formId = useId();
  const [room, setRoom] = useState(() => ROOMS.find((item) => item.id === roomId) ?? ROOMS[0]);
  const [day, setDay] = useState(initialDay);
  const [title, setTitle] = useState("");
  const [attendees, setAttendees] = useState("");
  const [description, setDescription] = useState("");
  const [startChoice, setStartChoice] = useState<number | null>(initialStart ?? null);
  const [endChoice, setEndChoice] = useState<number | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [booked, setBooked] = useState<Booking | null>(null);

  const validDay = isValidDay(day);
  const data = availability(room.id, validDay ? day : initialDay, store.state);
  const ranges = validDay ? bookableRanges(data, now) : [];
  const starts = startOptions(ranges, data.slot_minutes);
  const start = startChoice === null ? (starts[0] ?? null) : starts.includes(startChoice) ? startChoice : null;
  const ends = start === null ? [] : endOptions(ranges, start, data.slot_minutes);
  const end = endChoice === null ? (start === null ? null : defaultEnd(ends, start)) : ends.includes(endChoice) ? endChoice : null;

  const today = officeDay(now);
  let unavailable: string | null = null;
  if (!validDay) unavailable = "Choose a valid date.";
  else if (day < today) unavailable = "This date has passed. Choose today or a later date.";
  else if (!openWindow(day)) unavailable = "The office is closed on Fridays and Saturdays. Choose another date.";
  else if (starts.length === 0) unavailable = `${room.name} has no time left on this date. Choose another date or room.`;

  const clear = (...keys: (keyof Errors)[]) => setErrors((current) => ({ ...current, ...Object.fromEntries(keys.map((key) => [key, undefined])) }));

  function submit(event: FormEvent) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const found: Errors = {};
    if (!title.trim()) found.title = "Enter a title for the booking.";
    if (start === null || end === null) found.time = "Choose a start and end time.";
    const count = attendees.trim();
    if (count && (!/^\d+$/.test(count) || Number(count) < 1)) found.attendees = "Enter a whole number of people, or leave it empty.";
    else if (Number(count) > room.capacity) found.attendees = `${room.name} holds at most ${room.capacity} people.`;
    // Shown before the first is scrolled to, so there is room for its message.
    flushSync(() => {
      setErrors(found);
      setFailure(null);
    });
    if (Object.keys(found).length > 0) {
      // The first field to put right.
      const name = found.title ? "title" : found.time ? "start" : "attendees";
      const field = form.querySelector<HTMLElement>(`[name="${name}"]`);
      field?.focus({ preventScroll: true });
      field?.closest("[data-field]")?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (unavailable || start === null || end === null) return;
    const result = store.book({
      room_id: room.id,
      title: title.trim(),
      description: description.trim() || null,
      start_at: toApiInstant(start),
      end_at: toApiInstant(end),
      attendee_count: count ? Number(count) : null,
    });
    if ("error" in result) setFailure(result.error);
    else setBooked(result.booking);
  }

  if (booked) {
    return (
      <Dialog title="Room booked" onClose={() => onClose(booked)} size="lg">
        <BookingConfirmed booking={booked} onDone={() => onClose(booked)} onShowBookings={onShowBookings} />
      </Dialog>
    );
  }

  return (
    <Dialog
      title={`Book ${room.name}`}
      onClose={() => onClose()}
      size="lg"
      footer={
        <>
          {/* Beside the button that was pressed, however far the form is scrolled. */}
          {failure && (
            <Notice tone="error" className="mb-3">
              {failure}
            </Notice>
          )}
          <div className="flex gap-2 sm:justify-end [&>*]:max-sm:flex-1">
            <Button onClick={() => onClose()}>Close</Button>
            <Button type="submit" form={formId} variant="primary" disabled={!!unavailable}>
              Book room
            </Button>
          </div>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-4">
        <TextField
          label="Title"
          name="title"
          data-autofocus
          autoComplete="off"
          maxLength={TITLE_MAX}
          placeholder="e.g. Weekly team meeting"
          hint="Everyone can see the title on the schedule."
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            clear("title");
          }}
          error={errors.title}
        />
        <SelectField
          label="Room"
          name="room"
          value={room.id}
          onChange={(event) => {
            setRoom(ROOMS.find((item) => item.id === event.target.value) ?? room);
            setFailure(null);
            clear("time", "attendees");
          }}
          hint={room.amenities.map(amenityLabel).join(", ")}
        >
          {ROOMS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({capacityText(item).toLowerCase()})
            </option>
          ))}
        </SelectField>
        <TextField
          label="Date"
          type="date"
          name="date"
          min={today}
          value={day}
          onChange={(event) => {
            // Another day starts afresh, at its first free time.
            setDay(event.target.value);
            setStartChoice(null);
            setEndChoice(null);
            clear("time");
          }}
          hint={validDay ? formatDay(day) : undefined}
        />

        {unavailable ? (
          <Notice tone="warning">{unavailable}</Notice>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
            <SelectField
              label="Start"
              name="start"
              value={start ?? ""}
              onChange={(event) => {
                const next = Number(event.target.value);
                setStartChoice(next);
                setEndChoice(defaultEnd(endOptions(ranges, next, data.slot_minutes), next));
                clear("time");
              }}
              error={errors.time ?? (start === null ? `${room.name} is not free at the time you chose. Choose another.` : end === null ? "Choose an end time." : undefined)}
            >
              {start === null && (
                <option value="" disabled>
                  Choose a time
                </option>
              )}
              {starts.map((at) => (
                <option key={at} value={at}>
                  {formatTime(at)}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="End"
              name="end"
              value={end ?? ""}
              disabled={start === null}
              onChange={(event) => {
                // Choosing an end confirms the start shown with it.
                setStartChoice(start);
                setEndChoice(Number(event.target.value));
                clear("time");
              }}
            >
              {end === null && (
                <option value="" disabled>
                  {start === null ? "Choose a start first" : "Choose a time"}
                </option>
              )}
              {ends.map((at) => (
                <option key={at} value={at}>
                  {formatEndTime(at)} ({formatDuration(minutesBetween(start ?? at, at))})
                </option>
              ))}
            </SelectField>
          </div>
        )}

        <TextField
          label="Attendees"
          note="optional"
          name="attendees"
          inputMode="numeric"
          autoComplete="off"
          className="sm:max-w-40"
          value={attendees}
          onChange={(event) => {
            setAttendees(event.target.value);
            clear("attendees");
          }}
          error={errors.attendees}
          hint={`${room.name} holds up to ${room.capacity} people.`}
        />
        <TextAreaField
          label="Description"
          note="optional"
          name="description"
          rows={2}
          maxLength={DESCRIPTION_MAX}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          hint="Only you can see the description."
        />
      </form>
    </Dialog>
  );
}
