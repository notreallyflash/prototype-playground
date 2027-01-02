# Atrium

## What It Does
Meeting-room booking for teams: see every room's day side by side, choose a free half hour, fill in the details and get a confirmation, then find or cancel the booking under My Bookings. These are the screens of the live Atrium, the owner's own separate booking app, running inside Trail on invented demo data. This prototype isn't connected to it.

## Architecture
```
data.mjs (rooms, one invented working week)     localStorage (the visitor's changes)
        │                                                │
        └──────────────► bookings.mjs ◄──────────────────┘
                         a day's free and booked time,
                         the booking rules, My Bookings
                                 │
                         use-bookings.ts: book(), cancel(), reset()
                                 │
              ┌──────────────────┴──────────────────┐
              ▼                                     ▼
     Schedule (day, week, phone)               My Bookings
              │                                     │
     NewBooking → BookingConfirmed            BookingDetails → cancel
```

**What comes from Atrium.** The calendar, booking form, dialogs, phone layout, My Bookings, wording and light colours are Atrium's own, moved to Trail's tokens. `bookings.mjs` does what Atrium's server does: the same free time, rules and messages.

**What Trail does differently.** In Atrium's calendar, a free half hour looks empty until it is pointed at. Here it always shows a plus and its time, so it can be found by touch and at a glance. This is a deliberate improvement in the prototype, not a copy of Atrium. The booking rules are unchanged.

**What stays out.** Nothing here calls Atrium: no server, database, sign-in, Google Calendar or email. Atrium keeps running separately, and nothing done here reaches it. Its Admin area is not included.

**The demo week.** `data.mjs` holds one working week that repeats around today, so the schedule looks lived-in on any date. The people and meetings are invented. Only the visitor's changes are stored.

## Frontend / API
- No API. State lives in the browser under `trail:meeting-room:bookings`: `{ added: Booking[], cancelled: string[] }`.
- **Day view**: every room on one day. **Week view**: one room, Sunday to Saturday. The office is open 08:00 to 18:00, Sunday to Thursday, Kuwait time, whatever the visitor's own time zone.
- **Free times**: in the calendar, each free half hour that can still be booked shows a plus and its time. Pointing at it or focusing it adds a fill and an outline. Booked, ended and past times never show the plus.
- **Booking**: press a free half hour, "Book a room", or Book in a room's details. Start and end offer only free time, so a clash can't be picked. The rules are checked again when it is sent: half-hour steps, not in the past, within office hours, no overlap, no more people than the room holds.
- **Dialogs**: the title, and the booking form's buttons, stay in view; only the fields between them scroll. A field that needs correcting is brought into view with its label and message.
- **Demo notice**: "Demo · Sample data. No real rooms are booked." In the app bar from 1100px up, in a slim line under it below that.
- **Confirmation**: the dialog shows what was booked. Done shows it on the schedule, with focus on it.
- **After hours or at the weekend**, a message offers the next day with free time, and "Book a room" starts there.
- **Cancelling** takes two steps and frees the time. The booking stays under "Past & cancelled".
- **Reset demo** appears once something has changed, and asks first.
- **Privacy**: a title and who booked are visible to everyone; attendees and the description only to the person who booked.
- **Keyboard**: the calendar is one Tab stop. The arrow keys move between free times and rooms, Enter books. Escape closes dialogs.
- **Responsive**: below 640px, one room at a time with its free times and the day as a list, and the two sections in a bar at the bottom. Between that and the width all rooms need, the calendar scrolls sideways inside itself, with the times pinned.
- **Themes**: the light theme is Atrium's "Clay & Linen". Atrium has no dark theme, so the dark one was made for Trail from the same hues.

## Key Dependencies
- Nothing new. The dialogs use the browser's own `<dialog>`, and the date and time fields are native.
- `usePersistentState` from `components/control-panel`.
- DM Sans, Atrium's typeface, through `next/font`.

## Component Tree
```
MeetingRoomPage (page.tsx, server: checks access, passes PrototypeHeader)
└─ MeetingRoomPrototype (prototype.tsx: theme, font, h1)
   └─ MeetingRoom (client: section, place, messages)
      ├─ AppBar
      ├─ Schedule
      │  ├─ ViewSwitch, DateStepper, DatePicker, RoomButton
      │  ├─ CalendarGrid
      │  │  ├─ RoomColumnHeader (RoomInfoButton) or DayColumnHeader
      │  │  └─ BookingBlock
      │  ├─ MobileSchedule (below 640px, instead of the calendar)
      │  ├─ RoomPicker
      │  ├─ NewBooking → BookingConfirmed
      │  └─ BookingDetails
      ├─ MyBookings
      │  └─ BookingDetails
      ├─ ResetDialog
      └─ Toast
```

## Error Handling
- The form says what is wrong beside the field, and focus goes to the first one.
- A time that was taken or has passed while the form was open is not swapped for another: the form asks for a new choice.
- Stored bookings are checked one by one on loading; a damaged or clashing one is left out.
- If storage is unavailable, bookings last until the tab closes.
- The page waits for the visitor's clock before drawing the schedule, so the server's time never shows.

## File Structure
```
meeting-room/
├─ page.tsx               thin internal page: access check, title, Trail header
├─ prototype.tsx          entry point
├─ metadata.json
├─ HOW_IT_WORKS.md
├─ theme.module.css       Atrium's colours, light and dark
├─ fonts.ts, types.ts
├─ data.mjs               rooms, office hours, the demo week
├─ bookings.mjs           free and booked time, rules, stored changes (+ test)
├─ ranges.mjs             the starts and ends a booking may have
├─ time.mjs               dates and times in Kuwait time
├─ calendar.ts            weeks, the calendar's time axis, the phone's list
├─ rooms.ts, room-status.ts
├─ use-bookings.ts, use-now.ts, use-media-query.ts, use-scroll-mode.ts, use-fit-content.ts
├─ meeting-room.tsx       the two sections and their shared state
├─ app-bar.tsx, brand.tsx
├─ schedule.tsx, schedule-controls.tsx, column-headers.tsx
├─ calendar-grid.tsx, booking-block.tsx, mobile-schedule.tsx
├─ room-info.tsx, room-picker.tsx
├─ new-booking.tsx, booking-confirmed.tsx, booking-details.tsx
├─ my-bookings.tsx, status-badge.tsx, reset-dialog.tsx
└─ button.tsx, dialog.tsx, field.tsx, icons.tsx, notice.tsx, toast.tsx
```
