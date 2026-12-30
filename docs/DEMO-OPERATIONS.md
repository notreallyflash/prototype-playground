# Demonstration operations

How to keep Trail running for the supervisor demonstration on Thursday 31 December 2026, and what to do if it stops. What to show and say is in [SUPERVISOR-DEMO-GUIDE.md](SUPERVISOR-DEMO-GUIDE.md).

| | |
|---|---|
| **Open** | `http://localhost:3000` (not `127.0.0.1`) |
| **Runs from** | `C:\Users\HP\Projects\Trail\main` |
| **Start command** | `npm start` |
| **Version** | The 31 December release, once it is merged into `main` and [switched to](#switch-to-the-31-december-release) |
| **Before the switch, and to go back to** | `main` at `cd75da16cbc3095301ff00468778ef8e3f70d3fe`, build ID `nX4r8ZdyTlG_EbQQbXCdT` (in `.next\BUILD_ID`) |

All commands below are for PowerShell.

## Before presenting

1. **Plug the computer in and stop it sleeping.** On 29 December, Windows was set to sleep and turn the screen off after 3 minutes idle, even when plugged in, and to sleep when the lid closes. In Settings > System > Power & battery, set the screen and sleep times to **Never** while plugged in. Keep the lid open. Put the settings back afterwards.
2. **Pause Windows updates** until after the presentation (Settings > Windows Update). No restart was waiting on 29 December, but Windows can restart overnight, outside its active hours of 07:00 to 01:00.
3. **Check that Trail is running** (next section). Don't start it again if it is.
4. **Open `http://localhost:3000` and sign in** in the browser you will present with. A sign-in lasts seven days, and survives a server restart.
5. **Reset the demo data** (see "Demo data").

## Is Trail already running?

Run this before every `npm start`. It changes nothing:

```powershell
$c = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if ($c) { Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)" | Format-List ProcessId, CreationDate, CommandLine } else { "Port 3000 is free: Trail is not running" }
```

- **The command line contains `Trail\main` and `next start`:** Trail is running. Just open the address.
- **"Port 3000 is free":** start Trail.
- **Anything else:** another program has the port. Find out what it is before closing it.

The server may be running in the background with **no window**, so a missing window doesn't mean it has stopped. Its process ID changes at every start.

To check that it answers, this should print `200`:

```powershell
(Invoke-WebRequest http://localhost:3000/login -UseBasicParsing).StatusCode
```

## Start Trail after a restart

Trail does not start with Windows. Once the check above says the port is free:

```powershell
cd C:\Users\HP\Projects\Trail\main
npm start
```

Wait for `Ready`, a few seconds. Leave that window open: closing it stops Trail. No build is needed.

### "EADDRINUSE: address already in use"

Something is already using port 3000, almost always Trail itself. The second copy stops and the first keeps running. Open `http://localhost:3000`; if it works, there is nothing to fix. Don't use another port: sign-in accepts only `http://localhost:3000`.

## Demo data

| Prototype | Where changes are kept | After a server restart | How to reset |
|---|---|---|---|
| Stockroom | The server's memory, shared by everyone signed in | **Lost**: back to the original 60 products | **Reset demo data**, then **Reset** |
| Atrium | This browser | Kept | **Reset demo**, then **Reset demo** to confirm. It appears only after a change |
| Nightwire | This browser | Kept | No reset button: delete tasks left over from rehearsing. **Don't press Clear samples:** it empties the list, and the sample tasks don't come back |
| Nightwire Tuner | This browser | Kept | **Reset**. Also returns Nightwire to its own look |
| Motion Tuner | This browser | Kept | **Reset**. Also clears the compared curve. Saved curves stay: remove them one by one |

- **Stockroom's dates start from the day of its last reset or restart.** Reset it on the morning of the presentation so its recent activity is current.
- Atrium's reset removes only bookings made in this browser and restores ones cancelled there. It doesn't touch the live Atrium.
- Don't clear the browser's site data to reset: it also signs you out.

## Switch to the 31 December release

Do this once, with time to rehearse afterwards, and only after the release is merged into `main`. It takes about five minutes, and Trail is unavailable meanwhile. Stockroom's demo data resets.

1. Stop Trail: find its process with the check above, then `Stop-Process -Id <ProcessId>`.
2. Keep the present build beside `main`, not inside it, where the new build would read it. Going back then takes a minute:

   ```powershell
   cd C:\Users\HP\Projects\Trail\main
   Move-Item .next ..\next-cd75da1
   ```

3. Get the release, build it and start it. No packages changed, so no install is needed:

   ```powershell
   git pull --ff-only
   npm run build
   npm start
   ```

4. Open `http://localhost:3000`, reload, sign in, and check: an app called **Atrium** is there, **More projects** is below the prototypes, the theme control is one button, and Stockroom's costs are in KWD.

**To go back:** stop Trail, then in the same folder:

```powershell
git switch --detach cd75da1
Move-Item .next ..\next-release
Move-Item ..\next-cd75da1 .next
npm start
```

Then present with the earlier guide, from the branch `docs/supervisor-demo-guide`.

## Don't change before the presentation

This applies once the version you will present is running.

- **`.env.local`:** don't edit, move, replace or share it. It holds the password hash, session secret and address. Don't run `npm run password`.
- **`Trail\main`:** don't pull, switch branch, edit files or delete `.next` or `node_modules`.
- **The build:** don't run `npm run build`, `npm run verify`, `npm run finish`, `npm run thumbnails` or `npm run check:ui` in `Trail\main`. They can replace the files the running server is using.
- **Dependencies:** don't run `npm install`, `npm ci` or `npm update` there.
- **Node.js and the browser:** don't update them.

## What was checked, and what wasn't

On 30 December, on the release's own production builds (branch `feat/trail-kuwait-localization`):

- **Every group of browser checks passed, 1,646 checks in all, but in separate runs and not in one.** A single run was ended by low memory on this computer after 313 checks, none failed. The groups for the gallery links, Motion Tuner, Nightwire, Nightwire Tuner and Atrium ran on the build before the last one; only the widths of Stockroom's table columns changed after it.
- **The unit, metadata, public route and access tests passed** as well.
- **Known and intermittent:** if signing out of Stockroom fails while a delivery is still being saved, the page can come back without saying that it was recorded. The delivery is counted once and the level is right. It didn't happen in the last run, but nothing was changed to fix it. The version before this release does the same. To avoid it, wait for the "Received" message before signing out, reloading or leaving.
- **On GitHub:** see the checks on the release's pull request.
- **Not tested:** Firefox, Safari, a screen reader and physical phones. The switch and the way back, above, have not been rehearsed.

## If Trail becomes unavailable

Work down the list and stop when it works.

1. **Reload the page.** Check that the address is exactly `http://localhost:3000`.
2. **Run the check above.** If the port is free, start Trail.
3. **If Trail is listed but doesn't answer,** stop that process and start it again. This resets Stockroom. Use the ID from the check, and only if its command line contains `Trail\main`:

   ```powershell
   Stop-Process -Id <ProcessId>
   ```

4. **If the computer restarted,** sign in to Windows, then start Trail.

| What you see | Cause | What to do |
|---|---|---|
| "This site can't be reached" | The server isn't running | Start Trail |
| Sign-in or a Stockroom change is refused | Wrong address, such as `127.0.0.1` | Open `http://localhost:3000` |
| "Trail is not configured, so it is closed." | The settings weren't loaded | Check you started it in `Trail\main` and that `.env.local` is there. Don't recreate it |
| "Could not find a production build" | Wrong folder, or `.next` is missing | Check the folder first. If `..\next-cd75da1` is there and `.next` isn't, a switch was left half done: finish it. Only if `.next` is really gone, and Trail is stopped: `npm run build` (allow two minutes), then `npm start` |
| Pages load without styling, or show errors after a rebuild | The build changed under the running server | Stop Trail and start it again |

**Last resort:** if it can't be recovered within a couple of minutes, present from the pictures in `thumbnails\` and `docs\readme\`, which open without the server.
