/** Pure calculations on the availability response. No React, no network. */
import type { Availability } from "./types";
export interface Range {
    start: number;
    end: number;
}
/**
 * The parts of the day that can still be booked: the API's free intervals,
 * minus anything already in the past, snapped to the slot grid.
 * Empty on a non-working day or once the whole day is behind us.
 */
export declare function bookableRanges(availability: Availability, now: number): Range[];
/** Every slot a booking may start on. */
export declare function startOptions(ranges: Range[], slotMinutes: number): number[];
/**
 * Every time a booking starting at `start` may end: slot steps up to the end
 * of the free stretch it sits in, so the result can never overlap a booking.
 */
export declare function endOptions(ranges: Range[], start: number, slotMinutes: number): number[];
/** The end to preselect: one hour if the room is free that long, otherwise the longest shorter option. */
export declare function defaultEnd(ends: number[], start: number): number | null;
