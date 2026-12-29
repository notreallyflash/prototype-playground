/** @import { Availability, Booking, BookingRequest, DemoState, Interval } from "./types" */
import { CLOSE, OPEN, ROOMS, SLOT_MINUTES, VISITOR, WEEK, WORKING_DAYS } from "./data.mjs";
import { bookableRanges, startOptions } from "./ranges.mjs";
import { addDays, officeDay, officeMidnight, toApiInstant } from "./time.mjs";

// What Atrium's server does, over the demo schedule: a day's free and booked
// time (backend/app/bookings/schedule.py) and the rules a booking must pass
// (rules.py), with the same messages. Pure: "now" is always passed in.

const MINUTE = 60_000;
export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 2000;
/** How far back and ahead My Bookings lists the repeating demo week. */
const PAST_DAYS = 14;
const AHEAD_DAYS = 14;

/** @type {DemoState} */
export const UNCHANGED = { added: [], cancelled: [] };

const weekday = (/** @type {string} */ day) => new Date(`${day}T00:00:00Z`).getUTCDay();
/** @param {string} day @param {string} time */
const at = (day, time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return officeMidnight(day) + (hours * 60 + minutes) * MINUTE;
};

/** The office's hours on a day, or null when it is closed. @param {string} day */
export function openWindow(day) {
  return WORKING_DAYS.includes(weekday(day)) ? { start: at(day, OPEN), end: at(day, CLOSE) } : null;
}

/** @param {{ start_at: string, end_at: string }} a @param {{ start_at: string, end_at: string }} b */
const overlaps = (a, b) => Date.parse(a.start_at) < Date.parse(b.end_at) && Date.parse(b.start_at) < Date.parse(a.end_at);

/**
 * Every booking on a day, cancelled ones included, by start time.
 * @param {string} day @param {DemoState} state
 * @returns {(Booking & { booked_by: string, is_mine: boolean })[]}
 */
function allOn(day, state) {
  const added = state.added.filter((booking) => officeDay(booking.start_at) === day);
  const seeded = (WEEK[weekday(day)] ?? []).map(([room_id, start, end, title, who], index) => {
    const mine = typeof who === "string" ? null : who;
    const id = `seed-${day}-${index}`;
    return {
      id,
      room_id,
      title,
      description: mine?.description ?? null,
      start_at: toApiInstant(at(day, start)),
      end_at: toApiInstant(at(day, end)),
      status: /** @type {Booking["status"]} */ (mine?.cancelled || state.cancelled.includes(id) ? "cancelled" : "confirmed"),
      attendee_count: mine?.attendees ?? null,
      booked_by: typeof who === "string" ? who : VISITOR,
      is_mine: mine !== null,
    };
  });
  const own = added.map((booking) => ({
    ...booking,
    status: /** @type {Booking["status"]} */ (state.cancelled.includes(booking.id) ? "cancelled" : "confirmed"),
    booked_by: VISITOR,
    is_mine: true,
  }));
  return [...seeded, ...own].sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
}

/**
 * One room's day: its hours, its bookings, and the free time between them.
 * @param {string} roomId @param {string} day @param {DemoState} state @returns {Availability}
 */
export function availability(roomId, day, state) {
  const window = openWindow(day);
  const booked = allOn(day, state).filter((booking) => booking.room_id === roomId && booking.status === "confirmed");
  /** @type {Interval[]} */
  const intervals = [];
  if (window) {
    let cursor = window.start;
    for (const booking of booked) {
      const start = Date.parse(booking.start_at);
      if (start > cursor) intervals.push({ start_at: toApiInstant(cursor), end_at: booking.start_at, status: "free", booking_id: null });
      intervals.push({ start_at: booking.start_at, end_at: booking.end_at, status: "booked", booking_id: booking.id });
      cursor = Date.parse(booking.end_at);
    }
    if (cursor < window.end) intervals.push({ start_at: toApiInstant(cursor), end_at: toApiInstant(window.end), status: "free", booking_id: null });
  }
  return {
    date: day,
    slot_minutes: SLOT_MINUTES,
    window: window && { start_at: toApiInstant(window.start), end_at: toApiInstant(window.end) },
    // Only what everyone may see: no description or attendees.
    bookings: booked.map(({ id, title, start_at, end_at, booked_by, is_mine }) => ({ id, title, start_at, end_at, booked_by, is_mine })),
    intervals,
  };
}

/** The times a booking may start in a room on a day. @param {string} roomId @param {string} day @param {DemoState} state @param {number} now */
export function freeStarts(roomId, day, state, now) {
  return startOptions(bookableRanges(availability(roomId, day, state), now), SLOT_MINUTES);
}

/**
 * The first day from `day` on with free time, and a room that has some
 * (`roomId` when it does). Null if the next two weeks are full.
 * @param {string} day @param {string} roomId @param {DemoState} state @param {number} now
 */
export function nextFree(day, roomId, state, now) {
  const rooms = [roomId, ...ROOMS.map((room) => room.id)];
  for (let ahead = 0; ahead < 14; ahead += 1) {
    const candidate = addDays(day, ahead);
    const room = rooms.find((id) => freeStarts(id, candidate, state, now).length > 0);
    if (room) return { day: candidate, roomId: room };
  }
  return null;
}

/**
 * Why a booking can't be made, or null when it can.
 * @param {BookingRequest} request @param {DemoState} state @param {number} now
 */
export function refusal(request, state, now) {
  const room = ROOMS.find((item) => item.id === request.room_id);
  const start = Date.parse(request.start_at);
  const end = Date.parse(request.end_at);
  if (!room) return "This room is not available for booking.";
  if (!request.title.trim()) return "Enter a title for the booking.";
  if (request.title.length > TITLE_MAX) return `Use at most ${TITLE_MAX} characters.`;
  if ((request.description ?? "").length > DESCRIPTION_MAX) return `Use at most ${DESCRIPTION_MAX} characters.`;
  if (!(end > start)) return "The end must be after the start.";
  const slot = SLOT_MINUTES * MINUTE;
  if (start % slot || end % slot) return `Bookings must start and end on ${SLOT_MINUTES}-minute boundaries.`;
  if (start < now) return "Bookings cannot start in the past.";
  const window = openWindow(officeDay(start));
  if (!window) return "The room can't be booked on this day.";
  if (start < window.start || end > window.end) return `Bookings must be within office hours, ${OPEN} to ${CLOSE}.`;
  const count = request.attendee_count;
  if (count !== null && (!Number.isInteger(count) || count < 1)) return "Enter a whole number of people, or leave it empty.";
  if (count !== null && count > room.capacity) return `${room.name} holds at most ${room.capacity} people.`;
  const taken = allOn(officeDay(start), state).some(
    (booking) => booking.room_id === room.id && booking.status === "confirmed" && overlaps(booking, request),
  );
  return taken ? "That time has just been booked. Please choose another." : null;
}

/** @param {DemoState} state @param {BookingRequest} request @param {string} id */
export function withBooking(state, request, id) {
  /** @type {Booking} */
  const booking = { ...request, id, status: "confirmed" };
  return { booking, state: { ...state, added: [...state.added, booking] } };
}

/** Only a booking of the visitor's own that has not ended. @param {DemoState} state @param {string} id @param {number} now @returns {DemoState} */
export function withCancelled(state, id, now) {
  const booking = findMine(state, id);
  if (!booking || booking.status === "cancelled" || Date.parse(booking.end_at) <= now) return state;
  return { ...state, cancelled: [...state.cancelled, id] };
}

/** One of the visitor's own bookings, in full. @param {DemoState} state @param {string} id @returns {Booking | undefined} */
export function findMine(state, id) {
  const seedDay = /^seed-(\d{4}-\d{2}-\d{2})-\d+$/.exec(id)?.[1];
  const added = state.added.find((booking) => booking.id === id);
  const day = seedDay ?? (added && officeDay(added.start_at));
  return day ? allOn(day, state).find((booking) => booking.id === id && booking.is_mine) : undefined;
}

/**
 * The visitor's own bookings: still to come, soonest first, or ended and
 * cancelled, latest first.
 * @param {"upcoming" | "past"} scope @param {DemoState} state @param {number} now @returns {Booking[]}
 */
export function myBookings(scope, state, now) {
  const today = officeDay(now);
  const days = new Set(Array.from({ length: PAST_DAYS + AHEAD_DAYS + 1 }, (_, index) => addDays(today, index - PAST_DAYS)));
  for (const booking of state.added) days.add(officeDay(booking.start_at));
  for (const id of state.cancelled) {
    const booking = findMine(state, id);
    if (booking) days.add(officeDay(booking.start_at));
  }
  const mine = [...days].sort().flatMap((day) => allOn(day, state).filter((booking) => booking.is_mine));
  const upcoming = (/** @type {Booking} */ booking) => booking.status === "confirmed" && Date.parse(booking.end_at) > now;
  if (scope === "upcoming") return mine.filter(upcoming);
  // The demo week's own cancelled meeting is listed once its day has come, not for every week ahead.
  return mine
    .filter((booking) => !upcoming(booking))
    .filter((booking) => officeDay(booking.start_at) <= today || state.cancelled.includes(booking.id))
    .reverse();
}

/**
 * Whatever is stored, as valid changes: anything malformed is left out.
 * @param {unknown} stored @returns {DemoState}
 */
export function sanitize(stored) {
  const value = /** @type {{ added?: unknown, cancelled?: unknown } | null} */ (stored);
  if (typeof value !== "object" || value === null) return UNCHANGED;
  const cancelled = Array.isArray(value.cancelled) ? value.cancelled.filter((id) => typeof id === "string") : [];
  /** @type {DemoState} */
  let state = { added: [], cancelled };
  for (const item of Array.isArray(value.added) ? value.added : []) {
    if (typeof item?.id !== "string" || typeof item.title !== "string" || typeof item.start_at !== "string" || typeof item.end_at !== "string") continue;
    if (state.added.some((booking) => booking.id === item.id)) continue;
    const request = {
      room_id: item.room_id,
      title: item.title,
      description: typeof item.description === "string" ? item.description : null,
      start_at: item.start_at,
      end_at: item.end_at,
      attendee_count: typeof item.attendee_count === "number" ? item.attendee_count : null,
    };
    // Judged as if just before it starts, so one that has passed since is kept. A
    // cancelled one may share its time with the booking that took its place.
    const others = cancelled.includes(item.id) ? { added: [], cancelled: [...cancelled] } : state;
    const problem = refusal(request, others, Date.parse(item.start_at));
    if (problem && !cancelled.includes(item.id)) continue;
    if (Number.isNaN(Date.parse(item.start_at)) || Number.isNaN(Date.parse(item.end_at))) continue;
    if (!ROOMS.some((room) => room.id === item.room_id)) continue;
    state = withBooking(state, request, item.id).state;
  }
  return state;
}
