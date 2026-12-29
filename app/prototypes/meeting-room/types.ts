/** The shapes Atrium's API uses, so its screens work here unchanged. Times are ISO strings. */

export type BookingStatus = "confirmed" | "cancelled";

/** One of the visitor's own bookings, with what only they can see. */
export interface Booking {
  id: string;
  room_id: string;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string;
  status: BookingStatus;
  attendee_count: number | null;
}

/** What the form sends. */
export interface BookingRequest {
  room_id: string;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string;
  attendee_count: number | null;
}

export interface Room {
  id: string;
  name: string;
  capacity: number;
  description: string;
  amenities: string[];
}

/** What everyone sees on the schedule. */
export interface ScheduledBooking {
  id: string;
  title: string;
  start_at: string;
  end_at: string;
  booked_by: string;
  is_mine: boolean;
}

export interface Interval {
  start_at: string;
  end_at: string;
  status: "free" | "booked";
  booking_id: string | null;
}

/** One room on one day. `window` is null when the office is closed. */
export interface Availability {
  date: string;
  slot_minutes: number;
  window: { start_at: string; end_at: string } | null;
  bookings: ScheduledBooking[];
  intervals: Interval[];
}

/** The visitor's changes to the demo schedule: all that is stored. */
export interface DemoState {
  added: Booking[];
  /** Ids of cancelled bookings, added or seeded. */
  cancelled: string[];
}

/** Which part of the schedule is open. `day` null: today, whatever day that is. */
export interface Place {
  day: string | null;
  roomId: string;
  view: "day" | "week";
}
