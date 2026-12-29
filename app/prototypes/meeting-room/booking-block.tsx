import { spokenBookingTimes } from "./calendar";
import { formatTime, formatTimeRange } from "./time.mjs";
import type { ScheduledBooking } from "./types";

interface BookingBlockProps {
  booking: ScheduledBooking;
  /** The column's day: an overnight booking's accessible name names the other day. */
  day: string;
  top: number;
  height: number;
  ended: boolean;
  narrow: boolean;
  onOpen: () => void;
}

/**
 * One booking. Content priority: title, then time, then state ("Yours", "Ended"),
 * then who booked it. The booker is shown only where it fits whole (useFitContent);
 * it is always in the accessible name and in the details. Times are never cut.
 */
export function BookingBlock({ booking, day, top, height, ended, narrow, onOpen }: BookingBlockProps) {
  const own = booking.is_mine;
  const compact = height < 60;
  const tall = height >= 76;
  const range = formatTimeRange(booking.start_at, booking.end_at);
  const tags = (
    <>
      {ended && (
        <span
          data-tag="ended"
          className="inline-flex h-4 shrink-0 items-center rounded-[3px] px-[5px] text-[11px] font-bold tracking-[0.02em] text-muted-foreground shadow-[inset_0_0_0_1px_var(--past-line)]"
        >
          Ended
        </span>
      )}
      {own && (
        <span
          data-tag="yours"
          className={`inline-flex h-4 shrink-0 items-center rounded-[3px] px-[5px] text-[11px] font-bold tracking-[0.02em] ${
            ended ? "text-muted-foreground shadow-[inset_0_0_0_1px_var(--past-line)]" : "bg-primary text-primary-foreground"
          }`}
        >
          Yours
        </span>
      )}
    </>
  );
  const who = own ? null : (
    <span data-who className="truncate">
      {ended && !tall ? "· " : ""}
      {booking.booked_by}
    </span>
  );
  const meta = "truncate text-xs font-medium text-muted-foreground";
  // The whole range, or (where it does not fit whole, as in a narrow Week column) the start
  // time alone: useFitContent chooses, so a time is never cut. Both stay in the accessible name.
  const time = (
    <span className={meta}>
      <span data-range>{range}</span>
      <span data-range-start hidden>
        {formatTime(booking.start_at)}
      </span>
    </span>
  );
  const line3 = "flex min-w-0 items-center gap-1.5 overflow-hidden text-xs font-medium whitespace-nowrap text-muted-foreground";
  const title = (
    <span className={`truncate text-[0.8125rem] leading-[1.125rem] ${ended ? "font-medium" : "font-semibold"} ${compact ? "min-w-[3em] flex-[0_1_auto]" : ""}`}>
      {booking.title}
    </span>
  );

  const state = ended
    ? `${own ? "bg-(--past) before:w-[3px] before:bg-(--past-own-edge)" : "bg-(--past) before:bg-transparent"} text-muted-foreground shadow-[inset_0_0_0_1px_var(--past-line)] hover:bg-(--past-hover)`
    : own
      ? "bg-(--own) text-foreground before:bg-(--own-edge) hover:bg-(--own-hover)"
      : "bg-(--booked) text-foreground before:bg-(--booked-edge) hover:bg-(--booked-hover)";

  return (
    <button
      type="button"
      data-compact={compact || undefined}
      data-booking={booking.id}
      onClick={onOpen}
      aria-label={`${booking.title}, ${spokenBookingTimes(booking, day)}, ${
        own ? "your booking" : `booked by ${booking.booked_by}`
      }${ended ? ", ended" : ""}. Show details`}
      className={`absolute inset-x-[3px] z-[3] block min-w-0 overflow-clip rounded-md text-left before:absolute before:inset-y-0 before:left-0 before:w-1 before:content-[''] focus-visible:z-[5] focus-visible:outline-offset-1 ${
        compact ? "pr-1 pl-[11px]" : "py-[5px] pr-2 pl-[11px]"
      } ${state}`}
      style={{ top, height }}
    >
      <span
        className={`sticky top-[calc(var(--grid-top,182px)+4px)] flex min-w-0 ${
          compact ? "h-full flex-row items-center gap-[5px]" : "flex-col"
        }`}
      >
        {title}
        {compact ? (
          <>
            <span className="flex-none text-xs font-medium whitespace-nowrap text-muted-foreground">
              <span className={narrow ? "hidden" : "max-[1099px]:hidden"}>{range}</span>
              <span className={narrow ? "" : "hidden max-[1099px]:inline"}>{formatTime(booking.start_at)}</span>
            </span>
            {tags}
          </>
        ) : tall ? (
          <>
            {time}
            {(ended || own) && <span className={line3}>{tags}</span>}
            {who && <span className={line3}>{who}</span>}
          </>
        ) : (
          <>
            {time}
            {(ended || own || who) && (
              <span className={line3}>
                {tags}
                {who}
              </span>
            )}
          </>
        )}
      </span>
    </button>
  );
}
