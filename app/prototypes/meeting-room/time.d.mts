/**
 * Date and time helpers. Everything the employee sees is in the office time
 * zone, whatever time zone their device is set to.
 *
 * Two kinds of value are used:
 * - a calendar day, as a 'YYYY-MM-DD' string in the office time zone;
 * - an instant, as an ISO string with an offset (what the API sends and accepts).
 */
/** The instant the office day `day` (YYYY-MM-DD) begins: its midnight, as epoch ms. */
export declare function officeMidnight(day: string): number;
/** The office calendar day containing an instant, as YYYY-MM-DD. */
export declare function officeDay(instant: string | number | Date): string;
export declare function today(): string;
/** Office wall-clock time of an instant, as 24-hour HH:MM. */
export declare function formatTime(instant: string | number | Date): string;
/**
 * An end time for display. An end exactly at 00:00 is the close of the day, so it
 * reads "midnight": "17:00 – 00:00" looks like it runs backwards. Display only;
 * the instant itself is unchanged.
 */
export declare function formatEndTime(instant: string | number | Date): string;
/** '13:30 – 15:00', or '17:00 – midnight'. A start at 00:00 stays '00:00'. */
export declare function formatTimeRange(start: string | number, end: string | number): string;
/** 'Booked: Team sync, Sun 6 Dec 2026, 13:00 – 14:00.' for notifications. */
export declare function describeBooking(prefix: string, booking: {
    title: string;
    start_at: string;
    end_at: string;
}): string;
/** 'Sunday 6 December 2026' */
export declare function formatDay(day: string): string;
/** 'Dec', as on a calendar's page */
export declare function formatMonth(day: string): string;
/** 'Sun 6 Dec 2026' */
export declare function formatDayShort(day: string): string;
export declare function isValidDay(value: string | null | undefined): value is string;
export declare function addDays(day: string, count: number): string;
/** Minutes between two instants. */
export declare function minutesBetween(start: string | number, end: string | number): number;
/** '30 min', '1 h', '1 h 30 min' */
export declare function formatDuration(minutes: number): string;
/**
 * An instant as an ISO string for the API. Always carries an offset ('Z'),
 * never a bare local time.
 */
export declare function toApiInstant(epochMs: number): string;
/** Every slot boundary from start to end inclusive, as epoch milliseconds. */
export declare function slotBoundaries(start: string, end: string, slotMinutes: number): number[];
