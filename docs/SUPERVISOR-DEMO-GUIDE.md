# Supervisor demonstration guide

**For Thursday 31 December 2026,** and the release of that day (branch `feat/trail-kuwait-localization`). The main steps below were rehearsed in Chromium at 1280 × 800, dark theme, with the browser's clock set to Thursday 10:10 Kuwait time. That was before the release moved to dinars and Kuwait's day throughout. On the morning of 31 December every sequence below was walked through again on that day's build (`3d3b684`), and the steps and figures are as written here. The build now served is the branch's final commit. Since that walk-through it adds Pebble's updated card, a Stockroom fix for signing out while saving, a details page for each project under More projects, and a redesigned gallery: every card shows a drawn cover, not a screenshot (C-37). No step changes, but the gallery looks different from the rehearsal, and the steps were not walked through again on this build.

**Trail is at `http://localhost:3132`,** served from the folder `worktrees\project-covers`, with no window of its own. Not from `Trail\main`, and not on port 3000, 3100 or 3120.

**This guide covers what to show and say.** Starting, checking and recovering Trail is in [DEMO-OPERATIONS.md](DEMO-OPERATIONS.md), beside this file. Keep it open on the day.

**The one sentence to land:** Trail turns an idea into something people can use and judge, in one private place, before anyone commits to building it for real.

## Before you start

Allow ten minutes, on the computer and browser you will present with. Do the power, sleep and update steps in `DEMO-OPERATIONS.md` first.

1. **Check whether Trail is already running** before starting anything. The server can run in the background with no window, so not seeing one doesn't mean it has stopped. In PowerShell, this changes nothing:

   ```powershell
   Get-NetTCPConnection -LocalPort 3132 -State Listen -ErrorAction SilentlyContinue
   ```

   - **It prints a line:** port 3132 is in use, almost always by Trail. Don't start another server; go to step 2.
   - **It prints nothing:** Trail isn't running. Start it with the three lines in `DEMO-OPERATIONS.md`, not with `npm start`, which uses port 3000.
2. **Open `http://localhost:3132` exactly.** Not `127.0.0.1` and not port 3000: Trail accepts changes only from the address it was started with, so signing in and Stockroom would be refused. Sign in before the supervisor joins: every page but the sign-in page needs it.
3. **Start clean:** reset each prototype on the morning itself, as the table under "Demo data" in `DEMO-OPERATIONS.md` says. Stockroom should then say **10 need attention**.
4. **Set the theme to Dark** in the menu at the top right, browser zoom to 100% and the window to at least 1280px wide.
5. **Check that reduced motion is off** in Windows (Settings > Accessibility > Visual effects > Animation effects on). Otherwise Motion Tuner's cards change instantly, by design.
6. **Don't restart the server afterwards.** Stockroom's data lives in its memory.

**Time of day matters for Atrium.** On Thursday, the room called Meeting Room is free from 12:30 to 15:00 and from 16:00 to 18:00.
- Morning or midday: book **13:00**.
- Afternoon: book **16:30**.
- After 18:00: press **Go to Sun 3 January** first. Friday and Saturday are closed.

## The 10-minute flow

The order tells one story: two apps for everyday work, one app with its own character, then the two tools for refining how an app looks and moves.

| Time | Where | Do | Say |
|---|---|---|---|
| 0:00 | Gallery | Scroll once past the cards, to More projects and back, then open the **Atrium** card | "Five ideas, all running. Each is something you can use, not a picture of it. Below them is other work, at its real stage." |
| 1:00 | Atrium | Book a room, then find it in My Bookings | "This is a real office problem: which room is free, and is it mine?" |
| 2:45 | Stockroom | Review what needs attention, receive a delivery | "Same place, different job. This one has a server behind it." |
| 4:45 | Nightwire | Type a task in one line, move it to another day | "A prototype can have its own personality and still belong here." |
| 6:00 | Nightwire Tuner | Change a shape, choose a look, open Nightwire | "Now we change the design without editing code, and the app follows." |
| 7:30 | Motion Tuner | Compare two movements on a booking card | "And this is how we decide how it should feel." |
| 8:45 | How it works, then Gallery | Open one document, return to the Gallery | "Every idea explains itself. The next one is a folder away." |
| 9:30 | Close | Ask your question | "Which of these would you want your team to try first?" |

**The gallery isn't in this order.** It puts the most recently updated prototype first, so Stockroom has the large card at the top. Find each one by its name:
- **Apps:** Stockroom, then Atrium and Nightwire side by side below it.
- **Design tools:** Motion Tuner, then Nightwire Tuner.

If someone asks why Stockroom is first: it was updated last.

**Going back** is always the same: **← Gallery**, top left.

**If you are short of time,** drop Motion Tuner first, then the Stockroom history. Keep the Nightwire Tuner to Nightwire step: it is the clearest link between two prototypes.

## 1. Atrium

- **Problem:** finding a free room and knowing it is really yours.
- **Most impressive feature:** the schedule won't let you make a bad booking. Taken and past times aren't offered, and an end time never runs into the next meeting.
- **Let the supervisor:** pick the time and type the meeting's title. Every free half hour shows a plus sign and its time.

**Sequence**
1. Point out the status under each room's name, such as "Free until 11:00", and the line showing the time now.
2. In the **Meeting Room** column, press the free time you chose above, such as **+ 13:00**.
3. Type a title. Enter **11** attendees and press **Book room**: it explains that the room holds at most 10.
4. Change it to **6** and press **Book room**, then **Done**. The booking is on the schedule.
5. Open **My Bookings** to show it there too. In the afternoon the schedule opens at the present time, so scroll up to reach it. Mention that cancelling takes two steps.

**Be open about:** the screens come from Atrium, the owner's own booking app, but run here on invented data: the same made-up week of meetings and people repeats around today, and you book as an invented person, Layla Haddad. Nothing reaches Atrium, a calendar or email. Bookings are kept in this browser only, so nobody else sees them. Atrium's admin area isn't included.

## 2. Stockroom

- **Problem:** a small team needs to know what is running out, and to record what comes in and goes out.
- **Most impressive feature:** it says what to reorder and how many days are left, then updates everything from one recorded delivery.
- **Let the supervisor:** type the quantity and press **Record**.

**Sequence**
1. On the **10 need attention** card, press **Review**. The list shows only low and out-of-stock products, the most urgent first.
2. Open **Blue centrefeed roll**: 2 left, 1 day of stock, suggested reorder 49.
3. Type **49**. Before anything is saved it shows **Level 2 → 51**.
4. Press **Record**, and wait for **Received 49 × Blue centrefeed roll. Level 51.** The level, status, chart and history all change.
5. Close the panel: the card now says **9 need attention**.

**Be open about:** it is a demo, not an inventory system. The data is shared by everyone signed in, and resets when the server restarts. The costs, in Kuwaiti dinars, are illustrative and not quotations. There are no separate user accounts, suppliers or purchase orders.

**If asked about reliability:** if the connection drops while recording, retrying counts the delivery once, not twice.

**Wait for that message** before signing out, reloading or leaving the page. If Sign out is pressed while a delivery is still being saved and the sign-out fails, the page that comes back now says "Recorded: Received …" until **Done** is pressed, or that no answer came and Record will check. Either way it is counted once. Only after a sign-out that works is nothing said: Trail keeps nothing for whoever signs in next, and the delivery is in the product's history.

## 3. Nightwire

- **Problem:** adding a task usually means filling in a form.
- **Most impressive feature:** it understands a task typed as one line, and shows what it understood before you add it.
- **Let the supervisor:** press a day in the week to see only that day's tasks.

**Sequence**
1. Type `Send the report sunday #work !high`. Point out the three labels that appear: the day, the priority and the project.
2. Press **Add**. The week's blocks change: each block is a task. The list below is in order of when things are due: anything overdue, then **Today**, **Coming up** and **No date**.
3. Press the task's calendar button and choose **Tomorrow**.
4. Tick the task, then press **Undo**.

**Be open about:** tasks are saved in this browser only, with no accounts, sharing or reminders. Most of what is on screen is sample tasks.

## 4. Nightwire Tuner

- **Problem:** seeing a design change normally means asking a developer and waiting.
- **Most impressive feature:** you change real components, and Nightwire takes on the look straight away.
- **Let the supervisor:** choose the shape or the look.

**Sequence**
1. **Add** is already selected. Under **Shape and size**, press **Arrow**. Every button changes.
2. Press **Original** to compare with the shipped design, and press it again to return.
3. Open **Design system** and choose **Ice**. The whole look changes.
4. Press **Open Nightwire**. The app has the new look, with its tasks untouched.
5. Go back to Nightwire Tuner and press **Reset**.

**Be open about:** Nightwire takes on the colours, typeface, and each component's shape, corner and height, in this browser. Finer changes, such as padding, stay in the workbench and can be copied as CSS. It changes Nightwire only, not the other prototypes.

## 5. Motion Tuner

- **Problem:** "make it feel smoother" is hard to discuss when nobody can see the options side by side.
- **Most impressive feature:** two movements compared live on a familiar booking card. Before you compare, a sentence beside the card says in plain words what the chosen movement feels like.
- **Let the supervisor:** point at the card, move away, and say which version they prefer.

**Sequence**
1. Point at the room card, then away. It opens and closes on the chosen movement. Leave halfway to show it turning back smoothly. Read out the sentence: "Starts fast, then settles."
2. Press **Pin this one**, then **Steady**. Point at the top card: both cards move, the top one mechanical, the lower one settling.
3. Set the duration to **1500**, then **200**: both cards, slow and then quick.
4. Press **Swap**, so that the movement that settles is the current one. Then press **Copy**: this is the CSS a developer pastes in.

If a change goes wrong, press **Undo**: it takes back any change, Reset and Randomize included.

**Avoid** starting with the graph or the numbers. The card explains them.

**Be open about:** the room, stock and task cards are stand-ins with fixed, invented content. Pressing one books, receives or completes nothing, and it goes back once you leave. They aren't the real Atrium, Stockroom or Nightwire. Motion Tuner changes nothing in those; its result is copied by hand. Its settings are kept in this browser only.

## Closing: how Trail connects them

- **One way in:** one gallery, one sign-in, one way back, light and dark throughout.
- **More projects**, below the prototypes, is a list and not part of Trail: those projects don't run here. Each says its stage and has a page that says what exists and what doesn't. The cards show covers, which are artwork. The real pictures are on the details pages: LaunchPad's is a mock-up; Loop's is a screenshot.
- **One standard:** every prototype works on a phone-sized screen and by keyboard, and has a "How it works" page. Automated checks are set to run on every proposed change. For this release they ran on this computer only: on GitHub the job was not started, because of a billing restriction on the account.
- **One way to add more:** a coding agent builds a prototype as a folder from an idea, and Trail finds it. The owner reviews and approves it before it is added.

Say "connected" only for what is: the prototypes share a home, a standard and a process, and Nightwire Tuner restyles Nightwire. They don't share data.

**On the "How it works" page,** stay on "What It Does" at the top. The diagram below it shows how the parts connect, if someone asks.

## Limits to acknowledge

- Trail runs on this computer. It isn't hosted, and hosting needs HTTPS and more sign-in protection first.
- Everyone signs in with one shared password. There are no individual accounts.
- It was tested in Chromium, with phones simulated: not on a physical phone, in Safari or Firefox, or with a screen reader.
- The release is not merged. GitHub has run no check on it, because of a billing restriction on the account; it was checked on this computer.
- All data is invented.

## Likely questions

- **"Is this ready for staff?"** No. It is ready to be judged. Choosing which idea deserves real development is what it is for.
- **"Who builds the prototypes?"** Coding agents, from the owner's ideas and rules. The owner reviews every change before it is added. Employees can't create them from inside Trail.
- **"Is this the real Atrium?"** No. It shows Atrium's screens on demo data. The live Atrium keeps running separately, and nothing here reaches it.
- **"Is it in Arabic?"** Not yet. The interface is in English, with Kuwait time and dinars throughout.
- **"What would hosting take?"** A server with HTTPS, a fixed address, shared sign-in limits, and the privacy tests repeated there.

## If something goes wrong

**If Trail stops responding or a page won't load, go to "If Trail becomes unavailable" in `DEMO-OPERATIONS.md`** and work down its list. The table below covers only what can surprise you while Trail is running.

| What you see | What to do |
|---|---|
| Stockroom refuses a change | Check the address is `http://localhost:3132`, then sign in there |
| "Booking has finished for today" | Press **Go to Sun 3 January** and book there |
| Nightwire has odd colours or shapes | Nightwire Tuner, then **Reset** |
| Stockroom's numbers don't match this guide | **Reset demo data**, then **Reset** |
| Stockroom says "Recorded: Received …" when the page comes back | It was saved while you were signing out. Press **Done** |
| Stockroom says no answer came | Press **Record** once: it checks, and never counts the delivery twice |
| You signed out and back in, and nothing says whether a delivery was recorded | Look at the product's level and history. If the delivery is there, go on; don't enter it again |
| Nightwire's list is empty | The samples were cleared. Type two or three tasks and carry on |
| Motion Tuner's card jumps instead of moving | Reduced motion is on in Windows. **Play** still animates |
| The page doesn't load | Reload, and check the address. Then follow `DEMO-OPERATIONS.md`. A missing window doesn't mean the server has stopped, so check port 3132 before starting another. A restart resets Stockroom |
