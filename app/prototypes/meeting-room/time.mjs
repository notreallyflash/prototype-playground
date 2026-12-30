/**
 * Date and time helpers. Everything the employee sees is in the office time
 * zone, whatever time zone their device is set to.
 *
 * Two kinds of value are used:
 * - a calendar day, as a 'YYYY-MM-DD' string in the office time zone;
 * - an instant, as an ISO string with an offset (what the API sends and accepts).
 */
import { region } from "../../../lib/region.mjs";

const MINUTE = 60_000;
/** The instant the office day `day` (YYYY-MM-DD) begins: its midnight, as epoch ms. */
export function officeMidnight(day) {
  return region.startOfDay(day);
}
function toDate(instant) {
  return instant instanceof Date ? instant : new Date(instant);
}
/** The office calendar day containing an instant, as YYYY-MM-DD. */
export function officeDay(instant) {
  return region.dayOf(instant);
}
export function today() {
  return officeDay(Date.now());
}
/** Office wall-clock time of an instant, as 24-hour HH:MM. */
export function formatTime(instant) {
  return region.formatTime(instant);
}
/**
 * An end time for display. An end exactly at 00:00 is the close of the day, so it
 * reads "midnight": "17:00 – 00:00" looks like it runs backwards. Display only;
 * the instant itself is unchanged.
 */
export function formatEndTime(instant) {
  const time = formatTime(instant);
  return time === "00:00" ? "midnight" : time;
}
/** '13:30 – 15:00', or '17:00 – midnight'. A start at 00:00 stays '00:00'. */
export function formatTimeRange(start, end) {
  return `${formatTime(start)} – ${formatEndTime(end)}`;
}
/** 'Booked: Team sync, Sun 6 Dec 2026, 13:00 – 14:00.' for notifications. */
export function describeBooking(prefix, booking) {
  const day = formatDayShort(officeDay(booking.start_at));
  return `${prefix}: ${booking.title}, ${day}, ${formatTimeRange(booking.start_at, booking.end_at)}.`;
}
/** 'Sunday 6 December 2026' */
export function formatDay(day) {
  return region.formatDay(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(",", "");
}
/** 'Dec', as on a calendar's page */
export function formatMonth(day) {
  return region.formatDay(day, { month: "short" });
}
/** 'Sun 6 Dec 2026' */
export function formatDayShort(day) {
  return region.formatDay(day, { weekday: "short", day: "numeric", month: "short", year: "numeric" }).replace(",", "");
}
export function isValidDay(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
export function addDays(day, count) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
/** Minutes between two instants. */
export function minutesBetween(start, end) {
  return Math.round((toDate(end).getTime() - toDate(start).getTime()) / MINUTE);
}
/** '30 min', '1 h', '1 h 30 min' */
export function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0)
    return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
/**
 * An instant as an ISO string for the API. Always carries an offset ('Z'),
 * never a bare local time.
 */
export function toApiInstant(epochMs) {
  return new Date(epochMs).toISOString();
}
/** Every slot boundary from start to end inclusive, as epoch milliseconds. */
export function slotBoundaries(start, end, slotMinutes) {
  const boundaries = [];
  const last = toDate(end).getTime();
  for (let at = toDate(start).getTime(); at <= last; at += slotMinutes * MINUTE) {
    boundaries.push(at);
  }
  return boundaries;
}
