# Trail

Try ideas before they're built for real. Trail is a private prototype lab: ideas become prototypes, prototypes are tested, and findings become decisions. It is one Next.js app that holds many small, self-contained prototypes, so an idea can be used and judged before anyone commits to building it.

![The Trail gallery in dark mode, with an introduction above its apps, Stockroom first](docs/readme/gallery-dark.webp)

Trail was built to a brief titled "Designers, you need a prototype playground". Its aim is that a new prototype is fast to build, consistent with the others and hard to break, and that it can still be found and shown later. A coding agent builds each prototype as a folder in this repository, following the rules in [CLAUDE.md](CLAUDE.md). Trail finds the folder, adds it to the gallery, and keeps it private unless its owner says otherwise.

**Status.** The work is complete for a local handover: six prototypes (five from December and Prism, a small puzzle game added on 2 January 2027), the gallery, the sign-in gate and a CI workflow. The 31 December release was verified on this computer only: GitHub did not start its CI job (see [Status and limits](#status-and-limits)). Trail is **not deployed**, and should not be until the hosting requirements under [Status and limits](#status-and-limits) are met.

## How it works

- **A prototype is a folder.** `app/prototypes/<slug>/` holds a `metadata.json`, an entry component, a thin page and a `HOW_IT_WORKS.md`. There is no registry to edit and no "new prototype" button. Invalid metadata fails the build.
- **The gallery finds it.** Cards show a cover drawn for the prototype (original artwork about its idea, not a picture of its screen), the title, tags and a permanent entry number, in two sections worked out from the tags: apps and design tools. Search and tag filters animate with view transitions, and update instantly when reduced motion is on. Below them, **More projects** lists work outside Trail at its real stage; each has a cover and a page that says what exists and what doesn't. It is written by hand (`components/gallery/more-projects/projects.ts`) and isn't part of the count or the search.
- **Each prototype explains itself.** The title in a prototype's header opens its `HOW_IT_WORKS.md` as a page in the app, at `/how-it-works/<slug>`, so a colleague can read what it does and how it is built without opening GitHub. Signed in only, like everything else.
- **Each prototype keeps a record.** Beside how it works, every prototype has a `RECORD.md`, read in the app at `/record/<slug>`: why it exists, who asked (or "Not asked yet"), its success test, its stage, what was decided, dated iterations and the next action. Nothing is invented: the five records written on 1 January 2027 say that no colleague has asked for or tried any of them yet (C-40).
- **One lifecycle.** Research, Concept, In development, Working prototype, Deployed, with one meaning each (`lib/lifecycle.mjs`). Every card shows its stage the same way. The five prototypes are working prototypes: they run on the computer Trail is built on. Nothing is deployed.
- **Review Mode.** From a prototype's header, start a guided review: follow its test plan, mark each task completed, blocked or not applicable, write down observations and issues with a severity, and finish with a summary. Reviews stay in your browser; nothing is sent anywhere, and nothing is scored (C-38). A finished review reaches a prototype's record only by hand: copy it as Markdown, read it with the owner, and write down what was agreed.
- **Thumbnails are captured, not drawn.** `npm run thumbnails` runs a production build in headless Chromium and screenshots each prototype in light and dark.
- **Private by default.** A production build is always behind a shared-password sign-in. A prototype marked `"public": true` gets its own page at `/p/<slug>`. Nothing is public today.
- **Shared parts stay shared.** Design tokens, a small set of UI components and a control panel keep prototypes consistent. The panel sits at the side on desktop and in a bottom sheet on phones, with Reset and Randomize built in. Everything is designed for a 375px screen first, in both themes.
- **Checks run on every pull request.** Metadata, lint, types, a production build, browser checks and the access tests.

## The prototypes

| № | Prototype | What it is |
|---|---|---|
| 001 | [Motion Tuner](app/prototypes/motion-tuner/HOW_IT_WORKS.md) | Pick how a movement should feel, shape its curve while a card moves with it, compare two side by side, save versions, undo, and copy the code. Client-only; settings are kept in the browser. |
| 002 | [Stockroom](app/prototypes/stockroom/HOW_IT_WORKS.md) | Inventory for a small team: what needs reordering, deliveries, shipments, stocktakes and the catalogue, behind its own API. |
| 003 | [Nightwire](app/prototypes/nightwire/HOW_IT_WORKS.md) | A task manager with a cyber look: one-line entry that reads dates, overdue tasks first, then Today, Coming up and No date, undo, search, and the week's load as signal blocks. |
| 004 | [Nightwire Tuner](app/prototypes/nightwire-tuner/HOW_IT_WORKS.md) | Edits Nightwire's design system on its real components: colours, glow, typeface, and each component's shape and size. Nightwire follows live. |
| 005 | [Atrium](app/prototypes/meeting-room/HOW_IT_WORKS.md) | Meeting-room booking for teams: every room's day side by side, free times to pick, a confirmation, and your own bookings. The live product's screens on demo data, not connected to it. |

![Motion Tuner: an easing curve beside the room card it moves, and the control panel](docs/readme/motion-tuner-dark.webp)

The prototypes are different on purpose. Motion Tuner is a single screen with a control panel. Stockroom has records, an API, validation and every request state, so it tested whether a second, unrelated prototype fits the same platform.

<p>
  <img src="docs/readme/stockroom-dark.webp" alt="Stockroom on desktop: ten products need attention, listed with the most urgent first" width="68%">
  <img src="docs/readme/stockroom-phone-dark.webp" alt="Stockroom on a phone: a product's bottom sheet with its level, a 30-day sparkline and the record form" width="28%">
</p>

Stockroom's data is a shared demo held in the server's memory: everyone signed in sees the same 60 products, and it resets when the server restarts. Its costs are in Kuwaiti dinars and are illustrative, not quotations. It demonstrates the patterns; it is not an inventory system.

Trail is set up for Kuwait: an English interface, Kuwait time whatever the device's own clock says, and dinars with three decimals. That is configured in one file, `lib/region.mjs`.

## What is interesting in the architecture

- **The gate covers the files, not just the pages.** Protecting routes alone would still let a signed-out visitor download every private prototype's JavaScript from `/_next/static`. `proxy.ts` denies every request by default and admits only the files that the sign-in page and public prototypes load, from an allowlist computed at build time. [docs/ACCESS_ARCHITECTURE.md](docs/ACCESS_ARCHITECTURE.md) has the experiments behind this.
- **Two layers, and a checker for the second.** Every private page, metadata function and API route also checks access itself. `npm run check:access` parses the code and fails if one doesn't, so the rule does not depend on anyone remembering it.
- **One generated route per public prototype.** A shared `[slug]` route would put every prototype's code in the files that public pages load. `npm run routes` writes a separate route file for each public prototype instead.
- **Leak tests on real builds.** `npm run test:access` and `npm run test:routes` build fixture apps, request every built file signed out, and search for private code and titles. They were shown to fail when the protection is removed.
- **Writes come from one origin.** Every state-changing request, sign-in included, must carry an `Origin` exactly equal to `TRAIL_ORIGIN`. Nothing is inferred from `Host` or forwarded headers.
- **It closes rather than opens.** Missing or invalid secrets make Trail refuse every request. Whether the gate is on is decided when the code is built, so no environment variable can turn it off.
- **Stockroom's stock level is never stored.** It is the sum of a product's movements. Each movement request carries an id, so a retry is recorded once, and a stocktake based on an out-of-date level is refused as a conflict. The handlers are pure functions, tested without Next.

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui on Base UI · next-themes · Playwright for thumbnails and browser checks · Node's test runner · GitHub Actions.

There is no database. Settings live in the browser's `localStorage`, and Stockroom's demo data lives in server memory.

## Getting started

You need Git and Node 20.11 or newer, with npm. Development and the checks run on Node 22. CI's workflow also runs the unit tests on Node 20.11; nothing run on this computer does.

```
git clone https://github.com/notreallyflash/prototype-playground.git
cd prototype-playground
npm ci
npx playwright install chromium   # only for thumbnails and check:ui
npm run dev                       # http://localhost:3000
```

`npm run dev` has no sign-in and answers only on this computer. That is enough to browse the gallery and build a prototype.

On Windows, PowerShell may refuse to run `npm` ("running scripts is disabled on this system"). Use Git Bash or Command Prompt, or call `npm.cmd` and `npx.cmd`.

### Running it with the sign-in gate

A production build is always gated. It needs three values in `.env.local`; [.env.example](.env.example) describes each.

```
npm run password      # prints a generated password once, then two lines to copy
```

Put those two lines (`TRAIL_PASSWORD_HASH` and `TRAIL_SESSION_SECRET`) in `.env.local`, and add the origin:

```
TRAIL_ORIGIN=http://localhost:3000
```

Then build and start:

```
npm run build
npm start
```

Open **http://localhost:3000**, exactly. `TRAIL_ORIGIN` is the one address Trail accepts changes from: scheme, host and port, as the browser shows them. `npm start` prints `http://127.0.0.1:3000`, but to a browser that is a different origin, and signing in there is refused with a 403.

A few things follow from that rule:

- Without the two secrets, Trail answers every request with 503.
- Without `TRAIL_ORIGIN`, nobody can sign in or change anything. Stockroom needs it in `npm run dev` too, or its changes are refused.
- To try Trail on a phone, set `TRAIL_ORIGIN=http://<this computer's LAN address>:3000` and run `npm run start:lan`. This is plain HTTP, so the password crosses the network unencrypted: use it only on a network you trust.
- To change the password or sign everyone out, run `npm run password` again, replace both lines and restart.

`.env.local` is ignored by Git. Never commit real values.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server on this computer, no sign-in |
| `npm run build`, `npm start` | Production build and server, gated, on this computer |
| `npm run start:lan` | The same server, reachable from other devices on the network |
| `npm run password` | Generate the password and the two secrets |
| `npm run finish -- <slug>` | Finish a prototype, new or edited: entry number, `updatedAt`, routes, every check, thumbnails and browser checks, in order. `--check` is a dry run |
| `npm run verify` | Metadata, route and access checks, lint, typecheck and a production build. Run it before finishing a change outside a prototype |
| `npm run check:fast` | While working: static checks, unit and tool tests, a build, and the browser groups reached by everything this branch changed since it left `origin/main` (it prints that commit), uncommitted files included. A partial run, never release evidence. Anything shared or unknown, a base it can't resolve or no changed file makes it run `check:full` |
| `npm run check:full` | CI's commands in CI's order, with the whole browser suite and metadata compared with `origin/main` (`-- --base <branch>` for another). For a release or a shared change. It matches CI's commands, not its machine: CI runs on Ubuntu with Node 22 and repeats the unit tests on Node 20.11.0, and `check:full` does neither |
| `npm run check:ui` | The whole browser suite against a production build; add `-- --no-build` to reuse the last one. `-- --only <groups>` or `-- --skip-reliability` make a partial run, labelled so. Each group is timed |
| `npm run test:units` | Each prototype's pure logic |
| `npm run test:access` | The gate, including leak tests on real builds (about two minutes) |
| `npm run test:routes` | Public routes, with real builds (about a minute) |
| `npm run test:metadata` | The metadata checker's own tests |
| `npm run test:tools` | The finish command and the `HOW_IT_WORKS.md` reader |
| `npm run check:metadata -- --base origin/main` | Compare `updatedAt` with `main`, as CI does for a pull request |
| `npm run thumbnails -- <slug>` | Capture a prototype's light and dark thumbnails; with no slug, all of them |
| `npm run touch -- <slug>` | Bump a prototype's `updatedAt` after editing it |
| `npm run number -- <slug>` | Give a new prototype its permanent entry number |
| `npm run routes` | Regenerate the public routes after changing a `"public"` flag |

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) is set up to run `verify`, `check:ui` and all five test suites on every pull request. It ran on the earlier pull requests. On the 31 December release (pull request #38) it did not run: GitHub did not start the job, reporting that recent account payments had failed or the spending limit needed to be increased. That release has no CI result, passed or failed; what was checked for it, locally, is in [docs/DEMO-OPERATIONS.md](docs/DEMO-OPERATIONS.md#what-was-checked-and-what-wasnt).

## Project structure

```
app/
  prototypes/<slug>/       one folder per prototype: metadata, entry component, page, docs
  p/<slug>/                generated public routes, one per public prototype (none today)
  api/                     sign-in and sign-out, and a prototype's own API
  login/, thumbnails/      the sign-in page; the route that serves thumbnails
  how-it-works/, record/   a prototype's documentation and its record, as pages
  review/, projects/       Review Mode; the pages that describe projects outside Trail
components/                shared UI: gallery, control panel, headers, shadcn components
lib/
  access/                  sessions, passwords, rate limiting, the build-time allowlist
  region.mjs               Kuwait's days, times and dinars, for every prototype
  prototype-discovery.mjs  how prototypes are found, shared by the app and the scripts
proxy.ts                   the gate's first layer: deny by default, every request
scripts/                   checks, tests, thumbnail capture
thumbnails/                captured images, served only through the gated route
docs/                      decisions, access architecture, handover, design
```

## Adding a prototype

Prototypes are built in this repository by a coding agent, not through the website.

1. Describe the idea: what it is, and what should be adjustable.
2. Ask the agent to build it under [CLAUDE.md](CLAUDE.md). It creates the folder, registers an entry number, captures thumbnails and runs the checks.
3. It opens a pull request. You review and merge.

CLAUDE.md is written as instructions for the agent, but it is also the most complete description of how a prototype is put together.

## Documentation

| If you want to know | Read |
|---|---|
| How to build a prototype, and every rule it must follow | [CLAUDE.md](CLAUDE.md) |
| How access control works, and why it is built this way | [docs/ACCESS_ARCHITECTURE.md](docs/ACCESS_ARCHITECTURE.md) |
| What was decided and why, including where Trail departs from the brief | [docs/DECISIONS.md](docs/DECISIONS.md) |
| What is in scope, and what is deliberately not | [docs/SCOPE.md](docs/SCOPE.md) |
| Requirements, milestones and the evidence for each | [ROADMAP.md](ROADMAP.md) |
| The sprint of 1–3 January 2027: what is complete, in progress, blocked and deferred, with evidence | [docs/SPRINT-2027-01.md](docs/SPRINT-2027-01.md) |
| What to show in the 31 December demonstration, and in what order | [docs/SUPERVISOR-DEMO-GUIDE.md](docs/SUPERVISOR-DEMO-GUIDE.md) |
| How to run, switch and recover Trail for it, and what was tested | [docs/DEMO-OPERATIONS.md](docs/DEMO-OPERATIONS.md) |
| The state on 23 December 2026, known limitations and the hosting work that remains | [docs/HANDOVER.md](docs/HANDOVER.md) |
| How each prototype works | [Motion Tuner](app/prototypes/motion-tuner/HOW_IT_WORKS.md), [Stockroom](app/prototypes/stockroom/HOW_IT_WORKS.md), [Nightwire](app/prototypes/nightwire/HOW_IT_WORKS.md), [Nightwire Tuner](app/prototypes/nightwire-tuner/HOW_IT_WORKS.md), [Atrium](app/prototypes/meeting-room/HOW_IT_WORKS.md) |
| The visual identity, Field Notes | [docs/design/IDENTITY.md](docs/design/IDENTITY.md) |

[docs/README.md](docs/README.md) lists everything under `docs/`, including the proposals and the research that is outside the current scope.

## Status and limits

Trail runs locally. The limits below are known and recorded; [docs/HANDOVER.md](docs/HANDOVER.md#5-known-limitations) has the full list.

- **Not hosted.** The gate is tested locally, and was in CI on the earlier pull requests, not on a host. Before any deployment it needs HTTPS, sign-in limits that work across instances, rate limiting at the edge, and the leak tests repeated on the host (C-15 in [docs/DECISIONS.md](docs/DECISIONS.md)).
- **No CI result for the 31 December release.** The workflow is configured, but GitHub blocked the job from starting because of a billing restriction on the account. The release was verified locally and must not be merged until the job has run and passed. *(Note added 1 January 2027: true when written. The job has since run: it failed one browser check on two commits, the fault was corrected, and run 53185139776 passed every step on `2592c39`, on Ubuntu, with the unit tests on Node 20.11.0. See [docs/SPRINT-2027-01.md](docs/SPRINT-2027-01.md#githubs-checks). Not merged.)*
- **Tested in one browser engine.** The browser checks run in headless Chromium, with phone sizes emulated. There has been no test on a physical phone, in Safari, or with a screen reader.
- **Public sharing is unfinished.** The public routes work, but Open Graph images and videos for public prototypes are not built, so nothing is public.
- **No outside evidence yet.** No colleague has asked for a prototype or been watched using one. Each prototype's record says so, and its success test is a proposal until the owner agrees it.
- **A shared password, not accounts.** That was the decision for this version (D-16); the session code is written so that single sign-on can replace it.
