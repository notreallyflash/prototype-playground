import { formatWeekdayShort } from "./calendar";
import { RoomInfoButton, RoomStatusLine } from "./room-info";
import { capacityText } from "./rooms";
import { formatDay, officeDay } from "./time.mjs";
import type { Availability, Room } from "./types";

const META = "text-[0.8125rem] leading-[1.125rem] text-muted-foreground";

function bookingCount(data: Availability): string {
  const count = data.bookings.length;
  return count === 0 ? "No bookings" : `${count} booking${count === 1 ? "" : "s"}`;
}

/** A room's heading in the Day view: its name and details, how many it holds, and what it is doing. */
export function RoomColumnHeader({ room, data, now, day, onBook, onShowWeek }: { room: Room; data: Availability; now: number; day: string; onBook: () => void; onShowWeek: () => void }) {
  return (
    <div className="min-w-0 pt-2.5 pr-2.5 pb-1.5 pl-3.5">
      <div className="flex items-center justify-between gap-1">
        <h3 className="min-w-0 text-[0.9375rem] leading-5 font-semibold tracking-[-0.005em] break-words">{room.name}</h3>
        <RoomInfoButton room={room} onBook={onBook} onShowWeek={onShowWeek} />
      </div>
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className={META}>{capacityText(room)}</span>
        {data.window && (day === officeDay(now) ? <RoomStatusLine data={data} now={now} isToday /> : <span className={META}>{bookingCount(data)}</span>)}
      </div>
    </div>
  );
}

/** A day's heading in the Week view. */
export function DayColumnHeader({ day, data, today }: { day: string; data: Availability; today: string }) {
  const isToday = day === today;
  return (
    <div aria-current={isToday ? "date" : undefined} className={`min-w-0 px-3 py-2.5 ${isToday ? "shadow-[inset_0_-2px_0_var(--primary)]" : ""}`}>
      <h3 aria-label={formatDay(day)} className={`text-[0.9375rem] leading-5 font-semibold ${isToday ? "text-(--primary-strong)" : ""}`}>
        {formatWeekdayShort(day)}
      </h3>
      <span className={`block ${META}`}>{!data.window ? "Closed" : isToday ? "Today" : day < today ? "Past" : bookingCount(data)}</span>
    </div>
  );
}
