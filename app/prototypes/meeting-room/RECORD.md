# Atrium: record

## Purpose
Meeting-room booking for teams: see every room's day side by side, choose a free half hour, fill in the details, get a confirmation, and find or cancel the booking later. These are the screens of Atrium, the owner's own separate booking app (an independent personal project, as the owner stated on 2 January 2027; an earlier wording here called it the company's, which was wrong), running inside Trail on invented demo data. This prototype is not connected to it.

## Problem or question
Can a product that already exists be tried inside Trail, safely, without launching it, linking to it or touching it? (C-28)

A second question came with it: should a free time be visible before it is pointed at? In Trail's version it is. That is a deliberate difference from Atrium, approved by the owner on 29 December 2026.

## Requested by
The owner asked for Atrium to be brought into Trail (C-28, 29 December 2026). No request from the people who use Atrium is recorded.

## Success test
None was set when it was built.

Proposed, not yet agreed by the owner: on a tablet-sized touch screen, a person who has not seen it points to a free time without help and books it. This is the acceptance test written in the post-demo roadmap for showing free times; nobody has been observed doing it.

## Stage
**Working prototype**

This is the stage of the prototype in Trail, which runs on the computer Trail is built on and is not deployed. It says nothing about the live Atrium, which is a separate product.

## What exists
- A Day view of every room side by side, and a Week view of one room, Sunday to Saturday, with the office open 08:00 to 18:00, Sunday to Thursday.
- Free half hours that show a plus and their time at rest; booked and past times do not.
- A booking form with Atrium's rules, a confirmation, and My Bookings with a two-step cancel.
- A phone layout that lists free times as buttons.
- Reset demo, which asks first.
- Bookings kept in this browser only, on one invented working week. No real room is booked.

Not shown: Atrium's sign-in, Admin area, Google Calendar and email. It is a copy: later changes to Atrium do not arrive by themselves.

## Decisions
- **C-28 (proposed, awaiting the owner's review):** Atrium's screens are ported into the prototype's folder, and its server's rules are written again as pure functions over invented data. A link or an iframe was ruled out by the owner; calling Atrium's API would have put demo bookings in real calendars.
- **Owner, 29 December 2026:** free times are shown at rest, as Trail's improvement on Atrium, and described as such.
- **Shown as "Atrium":** the gallery calls the prototype Atrium; its folder is still meeting-room.
- **C-34 (owner set the standard):** Kuwait time, and a week that starts on Sunday.

## Guided review
Review Mode has a plan of three scenarios and seven tasks:

1. Find a free time.
2. Book a room.
3. Find and cancel a booking.

Bookings made during a review are kept in this browser only. Reset demo puts everything back.

Findings reach this record by hand. After a review, copy its summary as Markdown, read it with the owner, and add only what was agreed under Iterations, as a dated entry. A finding is one person's observation until then: it is not a verified defect, and it does not change the stage.

## Iterations
### 2026-12-29 Built
- Added as Meeting Room: Atrium's booking screens on demo data.
- Free times shown without hovering. Before this a free half hour looked like empty space on a touch screen.

### 2026-12-30 Kept in view, renamed, Kuwait time
- The booking button, errors and the demo notice stay in view.
- Shown as Atrium in the gallery.
- Kuwait time taken from Trail's one region module.

### 2027-01-01 Record started
- This record was written from the code, the decisions and the commit history. No review by a person outside the project has been recorded yet.

## Next action
No decision has been made about this prototype's future.

- Owner: agree or replace the success test above.
- Owner: decide whether showing free times at rest should be proposed to the people who run the live Atrium. Nothing has been proposed to them.
- Then: one guided review by someone who has not seen it, and the agreed findings added here.
