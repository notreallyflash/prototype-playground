# Demonstration operations

How to keep Trail running for the supervisor demonstration on Thursday 31 December 2026, and what to do if it stops. What to show and say is in [SUPERVISOR-DEMO-GUIDE.md](SUPERVISOR-DEMO-GUIDE.md).

| | |
|---|---|
| **Open** | `http://localhost:3100` (not `127.0.0.1`, and not port 3000) |
| **Runs from** | `C:\Users\HP\Projects\Trail\worktrees\kuwait-localization-lead` |
| **Version** | The 31 December release: branch `feat/trail-kuwait-localization`, build ID `dLnvqzic5IyEOVPpjSdK2` (in `.next\BUILD_ID`) |
| **Settings** | `C:\Users\HP\Projects\Trail\main\.env.local`, for the password hash and session secret only |
| **Address Trail accepts changes from** | `http://localhost:3100`, set when it is started. The settings file still names port 3000, so it must be set again at every start |
| **Start command** | See [Start Trail after a restart](#start-trail-after-a-restart). Plain `npm start` is wrong here: it uses port 3000 |

The release has not been merged, so `Trail\main` still holds the earlier version. Nothing is started there, and nothing listens on port 3000.

All commands below are for PowerShell.

## Before presenting

1. **Plug the computer in and stop it sleeping.** On 29 December, Windows was set to sleep and turn the screen off after 3 minutes idle, even when plugged in, and to sleep when the lid closes. In Settings > System > Power & battery, set the screen and sleep times to **Never** while plugged in. Keep the lid open. Put the settings back afterwards.
2. **Pause Windows updates** until after the presentation (Settings > Windows Update). No restart was waiting on 29 December, but Windows can restart overnight, outside its active hours of 07:00 to 01:00.
3. **Check that Trail is running** (next section). Don't start it again if it is.
4. **Open `http://localhost:3100` and sign in** in the browser you will present with. Every page but the sign-in page needs it. A sign-in lasts seven days, and survives a server restart.
5. **Reset the demo data** (see "Demo data").

## Is Trail already running?

Run this before starting Trail. It changes nothing:

```powershell
$c = Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue
if ($c) { Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)" | Format-List ProcessId, CreationDate, CommandLine } else { "Port 3100 is free: Trail is not running" }
```

- **The command line contains `next start` and `-p 3100`:** Trail is running. Just open the address.
- **"Port 3100 is free":** start Trail.
- **Anything else:** another program has the port. Find out what it is before closing it.

The server may be running in the background with **no window**, so a missing window doesn't mean it has stopped. Its process ID changes at every start.

To check that it answers, this should print `200`:

```powershell
(Invoke-WebRequest http://localhost:3100/login -UseBasicParsing).StatusCode
```

## Start Trail after a restart

Trail does not start with Windows. Once the check above says the port is free:

```powershell
cd C:\Users\HP\Projects\Trail\worktrees\kuwait-localization-lead
$env:TRAIL_ORIGIN = "http://localhost:3100"
node --env-file=C:\Users\HP\Projects\Trail\main\.env.local .\node_modules\next\dist\bin\next start -H 127.0.0.1 -p 3100
```

Wait for `Ready`, a few seconds. Leave that window open: closing it stops Trail. No build is needed.

- **The second line matters.** A value set in the window wins over the one in the settings file. Without it, Trail takes port 3000's address from the file: pages open, but signing in and every Stockroom change are refused.
- The command was rehearsed on 31 December on a spare port, with the same build and settings file: the sign-in page answered, and changes were accepted from the address given and refused from port 3000's.

### "EADDRINUSE: address already in use"

Something is already using port 3100, almost always Trail itself. The second copy stops and the first keeps running. Open `http://localhost:3100`; if it works, there is nothing to fix. Don't use another port without also changing `$env:TRAIL_ORIGIN` to match it: sign-in accepts only the address given at the start.

## Demo data

| Prototype | Where changes are kept | After a server restart | How to reset |
|---|---|---|---|
| Stockroom | The server's memory, shared by everyone signed in | **Lost**: back to the original 60 products | **Reset demo data**, then **Reset** |
| Atrium | This browser | Kept | **Reset demo**, then **Reset demo** to confirm. It appears only after a change |
| Nightwire | This browser | Kept | No reset button: delete tasks left over from rehearsing. **Don't press Clear samples:** it empties the list, and the sample tasks don't come back |
| Nightwire Tuner | This browser | Kept | **Reset**. Also returns Nightwire to its own look |
| Motion Tuner | This browser | Kept | **Reset**. Also clears the compared curve. Saved curves stay: remove them one by one |

- **Stockroom's dates start from the day of its last reset or restart.** Reset it on the morning of the presentation so its recent activity is current. It should then say **10 need attention**.
- Stockroom's reset is a change, so it works only at `http://localhost:3100`, signed in.
- Atrium's reset removes only bookings made in this browser and restores ones cancelled there. It doesn't touch the live Atrium.
- What a browser keeps belongs to the address. Anything rehearsed at another address or port isn't there at `http://localhost:3100`, and the other way round.
- Don't clear the browser's site data to reset: it also signs you out.

## Don't change before the presentation

This applies while the server is running.

- **`Trail\main\.env.local`:** don't edit, move, replace or share it. It holds the password hash and session secret. Don't run `npm run password`.
- **The worktree `kuwait-localization-lead`:** don't switch branch, pull, or delete `.next` or `node_modules`. Editing a document is safe; the server reads only the build.
- **The build:** don't run `npm run build`, `npm run verify`, `npm run typecheck`, `npm run finish`, `npm run thumbnails` or `npm run check:ui` there. They can replace the files the running server is using. `npm run check:ui -- --no-build` and the checks that don't build (`check:metadata`, `check:routes`, `check:access`, `lint`, `test:units`) leave them alone.
- **Dependencies:** don't run `npm install`, `npm ci` or `npm update` there.
- **Node.js and the browser:** don't update them.

## What was checked, and what wasn't

On 30 December, on the release's own production builds (branch `feat/trail-kuwait-localization`):

- **Every group of browser checks passed, 1,685 checks in all, but one group at a time and not in one run**, to spare this computer's memory. Seven failed at first because of a mistake in a new check, not in the page: it took words meant for screen readers for cut-off text. They passed once the check was corrected.
- **The unit, metadata, public route and access tests passed** as well.

On 31 December, on commit `3d3b684`, the one being served:

- **The checks that don't build passed:** metadata against `main`, public routes, access (20 server entry points), lint, and all 339 unit tests.
- **A walk through the demonstration passed,** on a second copy of the same build on a spare port: the gallery, More projects, search, the three themes, the way into and out of all five prototypes at 1280 and 375px, and each prototype's steps from the guide. No page reported an error.
- **Not repeated that day:** the 1,685 browser checks, the typecheck and the build, because they would have written over the build in use.

Still true:

- **Known and intermittent:** if signing out of Stockroom fails while a delivery is still being saved, the page can come back without saying that it was recorded. The delivery is counted once and the level is right. It didn't happen in the last run, but nothing was changed to fix it. The version before this release does the same. To avoid it, wait for the "Received" message before signing out, reloading or leaving.
- **On GitHub, no check has run.** The job on the release's pull request (#38) was not started: GitHub reports that recent account payments have failed or the spending limit needs to be increased. It shows as failed after four seconds, with no steps. Everything above is local evidence. The release is not to be merged until that job has run and passed.
- **Not tested:** Firefox, Safari, a screen reader and physical phones. Everything was checked in Chromium, with phones simulated.

## If Trail becomes unavailable

Work down the list and stop when it works.

1. **Reload the page.** Check that the address is exactly `http://localhost:3100`.
2. **Run the check above.** If the port is free, start Trail.
3. **If Trail is listed but doesn't answer,** stop that process and start it again. This resets Stockroom. Use the ID from the check, and only if its command line contains `next start` and `-p 3100`:

   ```powershell
   Stop-Process -Id <ProcessId>
   ```

4. **If the computer restarted,** sign in to Windows, then start Trail.

| What you see | Cause | What to do |
|---|---|---|
| "This site can't be reached" | The server isn't running, or the address has port 3000 | Check the address, then start Trail |
| Sign-in or a Stockroom change is refused | Wrong address, such as `127.0.0.1`, or Trail was started without `$env:TRAIL_ORIGIN` | Open `http://localhost:3100`. If it is still refused, stop Trail and start it with all three lines |
| "Trail is not configured, so it is closed." | The settings weren't loaded | Check the path after `--env-file=` and that the file is there. Don't recreate it |
| "Could not find a production build" | Wrong folder, or `.next` is missing | Check you are in `worktrees\kuwait-localization-lead`. Only if `.next` is really gone, and Trail is stopped: `npm run build` there (allow two minutes), then start Trail |
| Pages load without styling, or show errors after a rebuild | The build changed under the running server | Stop Trail and start it again |

**Last resort:** if it can't be recovered within a couple of minutes, present from the pictures in `thumbnails\` and `docs\readme\`, which open without the server.
