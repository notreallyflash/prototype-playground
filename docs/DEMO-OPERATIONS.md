# Demonstration operations

How to keep Trail running for the supervisor demonstration on Thursday 31 December 2026, and what to do if it stops. What to show and say is in [SUPERVISOR-DEMO-GUIDE.md](SUPERVISOR-DEMO-GUIDE.md).

> **State on 1 January 2027: Trail is not running.** Checked on this computer on 1 January 2027, twice: nothing was listening on port 3132 (or on any port from 3100 to 3160) and no Node process was running. The server described below was found stopped; when it stopped is not known. The table and steps below are kept as written for 31 December: they say how it was run and how to start it again, not that it is up. No replacement has been started, and there is no address to open until one is. Go by "Check whether Trail is running" below, never by this page.

| | |
|---|---|
| **Open** | `http://localhost:3132` (not `127.0.0.1`, and not port 3000) |
| **Runs from** | `<Trail folder>\worktrees\project-covers` |
| **Version** | The 31 December release: the final commit of branch `feat/trail-kuwait-localization` (covers and the gallery redesign, C-37), build ID `ZS-hPAaT9D9XYfJelAqpk` (in `.next\BUILD_ID`) |
| **Settings** | `<Trail folder>\main\.env.local`, for the password hash and session secret only |
| **Window** | None: it was started in the background. Go by the check below |
| **Address Trail accepts changes from** | `TRAIL_ORIGIN`, which must be exactly `http://localhost:3132`. It is set when Trail is started. The settings file still names port 3000, so it must be set again at every start |
| **Start command** | See [Start Trail after a restart](#start-trail-after-a-restart). Plain `npm start` is wrong here: it uses port 3000 |

The release has not been merged, so `Trail\main` still holds the earlier version. Nothing is started there, and nothing listens on port 3000 or 3100. Earlier on 31 December the demonstration ran on port 3100 from another folder; that server has stopped and is not to be started again. Only one Trail runs.

All commands below are for PowerShell.

## Before presenting

1. **Plug the computer in and stop it sleeping.** On 29 December, Windows was set to sleep and turn the screen off after 3 minutes idle, even when plugged in, and to sleep when the lid closes. In Settings > System > Power & battery, set the screen and sleep times to **Never** while plugged in. Keep the lid open. Put the settings back afterwards.
2. **Pause Windows updates** until after the presentation (Settings > Windows Update). No restart was waiting on 29 December, but Windows can restart overnight, outside its active hours of 07:00 to 01:00.
3. **Check that Trail is running** (next section). Don't start it again if it is.
4. **Open `http://localhost:3132` and sign in** in the browser you will present with. Every page but the sign-in page needs it. A sign-in lasts seven days, and survives a server restart.
5. **Reset the demo data** (see "Demo data").

## Is Trail already running?

Run this before starting Trail. It changes nothing:

```powershell
$c = Get-NetTCPConnection -LocalPort 3132 -State Listen -ErrorAction SilentlyContinue
if ($c) { Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)" | Format-List ProcessId, CreationDate, CommandLine } else { "Port 3132 is free: Trail is not running" }
```

- **The command line contains `next start` and `-p 3132`:** Trail is running. Just open the address.
- **"Port 3132 is free":** start Trail.
- **Anything else:** another program has the port. Find out what it is before closing it.

The server now running has **no window**: it was started in the background. Go by this check. Its process ID changes at every start.

To check that it answers, this should print `200`:

```powershell
(Invoke-WebRequest http://localhost:3132/login -UseBasicParsing).StatusCode
```

## Start Trail after a restart

`<Trail folder>` is the folder on the demonstration computer that holds Trail's checkouts (`main` and `worktrees`). Put its full path in place of it below.

Trail does not start with Windows. Once the check above says the port is free:

```powershell
cd "<Trail folder>\worktrees\project-covers"
$env:TRAIL_ORIGIN = "http://localhost:3132"
node --env-file="<Trail folder>\main\.env.local" .\node_modules\next\dist\bin\next start -H 127.0.0.1 -p 3132
```

Wait for `Ready`, a few seconds. Leave that window open: closing it stops Trail. No build is needed.

- **The second line matters.** A value set in the window wins over the one in the settings file. Without it, Trail takes port 3000's address from the file: pages open, but signing in and every Stockroom change are refused.
- The server now running was started with these three lines on 31 December. The sign-in page answered. On the earlier server, on port 3120, changes were accepted from `http://localhost:3120` and refused from `127.0.0.1:3120` and from ports 3000 and 3100; that was not repeated by script on this one, because no script has the password.

### "EADDRINUSE: address already in use"

Something is already using port 3132, almost always Trail itself. The second copy stops and the first keeps running. Open `http://localhost:3132`; if it works, there is nothing to fix. Don't use another port without also changing `$env:TRAIL_ORIGIN` to match it: sign-in accepts only the address given at the start.

## Demo data

| Prototype | Where changes are kept | After a server restart | How to reset |
|---|---|---|---|
| Stockroom | The server's memory, shared by everyone signed in | **Lost**: back to the original 60 products | **Reset demo data**, then **Reset** |
| Atrium | This browser | Kept | **Reset demo**, then **Reset demo** to confirm. It appears only after a change |
| Nightwire | This browser | Kept | No reset button: delete tasks left over from rehearsing. **Don't press Clear samples:** it empties the list, and the sample tasks don't come back |
| Nightwire Tuner | This browser | Kept | **Reset**. Also returns Nightwire to its own look |
| Motion Tuner | This browser | Kept | **Reset**. Also clears the compared curve. Saved curves stay: remove them one by one |

- **Stockroom's dates start from the day of its last reset or restart.** Reset it on the morning of the presentation so its recent activity is current. It should then say **10 need attention**.
- Stockroom's reset is a change, so it works only at `http://localhost:3132`, signed in.
- Atrium's reset removes only bookings made in this browser and restores ones cancelled there. It doesn't touch the live Atrium.
- What a browser keeps belongs to the address. Anything rehearsed at another address or port isn't there at `http://localhost:3132`, and the other way round.
- Don't clear the browser's site data to reset: it also signs you out.

## Don't change before the presentation

This applies while the server is running.

- **`Trail\main\.env.local`:** don't edit, move, replace or share it. It holds the password hash and session secret. Don't run `npm run password`.
- **The worktree `project-covers`:** don't switch branch, pull, or delete `.next` or `node_modules`. Editing a document is safe; the server reads only the build.
- **The build:** don't run `npm run build`, `npm run verify`, `npm run typecheck`, `npm run finish`, `npm run thumbnails` or `npm run check:ui` there. They can replace the files the running server is using. `npm run check:ui -- --no-build` and the checks that don't build (`check:metadata`, `check:routes`, `check:access`, `lint`, `test:units`) leave them alone.
- **Dependencies:** don't run `npm install`, `npm ci` or `npm update` there.
- **Node.js and the browser:** don't update them.

## What was checked, and what wasn't

On 30 December, on the release's own production builds (branch `feat/trail-kuwait-localization`):

- **Every group of browser checks passed, 1,685 checks in all, but one group at a time and not in one run**, to spare this computer's memory. Seven failed at first because of a mistake in a new check, not in the page: it took words meant for screen readers for cut-off text. They passed once the check was corrected.
- **The unit, metadata, public route and access tests passed** as well.

On the morning of 31 December, on commit `3d3b684`, served then:

- **The checks that don't build passed:** metadata against `main`, public routes, access (20 server entry points), lint, and all 339 unit tests.
- **A walk through the demonstration passed,** on a second copy of the same build on a spare port: the gallery, More projects, search, the three themes, the way into and out of all five prototypes at 1280 and 375px, and each prototype's steps from the guide. No page reported an error.
- **Not repeated that day:** the 1,685 browser checks, the typecheck and the build, because they would have written over the build in use.

Later on 31 December, on commit `38d6c96`, which was served on port 3120 until the final build replaced it:

- **Stockroom while signing out:** 28 browser checks passed on the build being served, on a second copy of it on a spare port: 16 new ones for a delivery saved while Sign out is pressed, and the 12 for a sign-out that fails. Before that, the other sign-out checks (17) and three neighbouring groups (66) passed on a build of the same code.
- **The checks that don't build passed again,** with all 339 unit tests and the typecheck.
- **The gallery's changes** (Pebble's card, Motion Tuner's thumbnail) were checked on their own build, of commit `65bc540`.
- **Signed out, that server** showed the sign-in page, sent `/` there and refused Stockroom's data. That much was checked by script. Signing in was not: no script had the password.
- **Signing in was confirmed by the owner, by hand,** at `http://localhost:3120` on 31 December, with Stockroom saying 10 need attention. No automated check has signed in to that server or to the one now running; the browser checks sign in to their own copies, with passwords of their own.
- **Not repeated:** the 1,685 browser checks and the walk through the demonstration.

Last on 31 December, on the branch's final commit (covers and the gallery redesign, C-37), the one now served:

- **`npm run verify` passed:** metadata, routes, access, lint, typecheck and a production build.
- **All 1,704 browser checks passed** (`npm run check:ui -- --no-build`) on the build now served, on a copy of it on a spare port. A first run failed 5: no focus outline on a project card's link, and the first card's text below the fold at 1280 × 800. Both were fixed before this build.
- **The server now running** answered the sign-in page and sent `/` there when signed out. Signing in to it has not been confirmed: the owner does that by hand.
- **Stockroom starts from its original data:** the earlier server was stopped, and Stockroom's data lives in the server's memory.
- **Not repeated:** the walk through the demonstration, step by step. The gallery looks different from the rehearsal: covers in place of screenshots.

Still true:

- **Signing out of Stockroom while a delivery is being saved** no longer loses its confirmation. This was the known gap of earlier builds, fixed in `38d6c96`:
  - If the answer comes before the page has gone and the sign-out then fails, the page that comes back says "Recorded: Received …" with the level, in the product's form, or on the page if the product is closed, until **Done** is pressed. Pressing Record meanwhile sends nothing.
  - If the page has gone before the answer, it comes back saying that no answer came and that the delivery may have been recorded. Pressing Record checks, and it is never counted twice.
  - **What remains:** if the sign-out works, the person who pressed it is not told afterwards. Everyone shares one password, so Trail can't tell who signs in next and keeps nothing for them. The delivery is counted once and is in the product's history.
  - It is still simplest to wait for the "Received" message before signing out, reloading or leaving.
- **On GitHub, no check has run.** The job on the release's pull request (#38) was not started: GitHub reports that recent account payments have failed or the spending limit needs to be increased. It shows as failed after four seconds, with no steps. Everything above is local evidence. The release is not to be merged until that job has run and passed. *(Note added 1 January 2027: true when written. The job has since run: it failed one browser check on two commits, the fault was corrected, and run 53185139776 passed every step on `2592c39`, on Ubuntu, with the unit tests on Node 20.11.0. See [SPRINT-2027-01.md](SPRINT-2027-01.md#githubs-checks). Not merged.)*
- **Not tested:** Firefox, Safari, a screen reader and physical phones. Everything was checked in Chromium, with phones simulated.

## If Trail becomes unavailable

Work down the list and stop when it works.

1. **Reload the page.** Check that the address is exactly `http://localhost:3132`.
2. **Run the check above.** If the port is free, start Trail.
3. **If Trail is listed but doesn't answer,** stop that process and start it again. This resets Stockroom. Use the ID from the check, and only if its command line contains `next start` and `-p 3132`:

   ```powershell
   Stop-Process -Id <ProcessId>
   ```

4. **If the computer restarted,** sign in to Windows, then start Trail.

| What you see | Cause | What to do |
|---|---|---|
| "This site can't be reached" | The server isn't running, or the address has port 3000 | Check the address, then start Trail |
| Sign-in or a Stockroom change is refused | Wrong address, such as `127.0.0.1`, or Trail was started without `$env:TRAIL_ORIGIN` | Open `http://localhost:3132`. If it is still refused, stop Trail and start it with all three lines |
| "Trail is not configured, so it is closed." | The settings weren't loaded | Check the path after `--env-file=` and that the file is there. Don't recreate it |
| "Could not find a production build" | Wrong folder, or `.next` is missing | Check you are in `worktrees\project-covers`. Only if `.next` is really gone, and Trail is stopped: `npm run build` there (allow two minutes), then start Trail |
| Pages load without styling, or show errors after a rebuild | The build changed under the running server | Stop Trail and start it again |

**Last resort:** if it can't be recovered within a couple of minutes, present from the pictures in `thumbnails\` and `docs\readme\`, which open without the server.
